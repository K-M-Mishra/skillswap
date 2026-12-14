import assert from 'node:assert/strict';
import test from 'node:test';
import { SUBMISSION_INFO } from '../src/config/submission.js';
import { createInitialState } from '../src/data/seedData.js';
import {
  loadStateFromStorage,
  resetStorageState,
  saveStateToStorage,
} from '../src/services/storage.js';
import { BOOKING_STATUSES, TRANSACTION_TYPES } from '../src/utils/constants.js';
import {
  generateWalletCsv,
  getMentorLeaderboard,
  getRecommendedOffers,
  groupUpcomingBookingsByDate,
} from '../src/utils/insights.js';
import {
  addSlotToOffer,
  bookSession,
  calculateCancellationRefund,
  cancelSession,
  completeSession,
  createOffer,
  filterAndSortOffers,
  getOfferRatingStats,
  getOpenSlots,
  isOfferFullyBooked,
  rateSession,
  removeSlotFromOffer,
  sessionsOverlap,
  verifyLedgerIntegrity,
} from '../src/utils/skillSwapEngine.js';

const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;
const DAY = 24 * HOUR;

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

test('Audit Invariant: >=12 offers, 10 starting credits, 7-day open slots, reconciled ledgers', () => {
  const now = Date.now();
  const state = createInitialState(now);
  assert.ok(state.offers.length >= 12, 'Must have at least 12 skill offers');

  for (const member of state.members) {
    assert.equal(member.startingCredits, 10);
  }
  assert.equal(state.members[0].balance, 10);

  for (const offer of state.offers) {
    assert.ok(offer.creditCost >= 1 && offer.creditCost <= 5);
    assert.ok([30, 60].includes(offer.duration));
    assert.ok(['Beginner', 'Intermediate', 'Advanced'].includes(offer.level));
    const open = getOpenSlots(offer, now);
    for (const s of open) {
      const diff = Date.parse(s.startTime) - now;
      assert.ok(diff > 0 && diff <= 7 * DAY, `Open slot ${s.id} must be within next 7 days`);
    }
  }

  const integrity = verifyLedgerIntegrity(state);
  assert.equal(integrity.ok, true, integrity.issues.join('; '));
});

test('TEST 1 & TEST 21: Book 3-credit session with 10 credits -> balance 7, ledger recorded, mentor gets 0 at booking', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const mentorBefore = state.members.find((m) => m.id === 'mem-devon').balance;

  const res = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });

  assert.equal(res.ok, true);
  assert.equal(res.state.members.find((m) => m.id === 'mem-maya').balance, 7);
  assert.equal(res.state.members.find((m) => m.id === 'mem-devon').balance, mentorBefore);
  assert.equal(res.transaction.type, TRANSACTION_TYPES.BOOKING);
  assert.equal(res.transaction.amount, -3);
  assert.equal(res.transaction.bookingId, res.booking.id);
  assert.equal(verifyLedgerIntegrity(res.state).ok, true);
});

test('TEST 2: Try booking a 5-credit session with 4 credits -> blocked for insufficient credits', () => {
  const now = Date.now();
  const state = createInitialState(now);
  assert.equal(state.members.find((m) => m.id === 'mem-devon').balance, 4);

  const res = bookSession(state, {
    learnerId: 'mem-devon',
    offerId: 'off-113',
    slotId: 'slot-113-2',
    nowMs: now,
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'INSUFFICIENT_CREDITS');
});

test('TEST 3: Try booking own offer -> blocked with clear message', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const res = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-101',
    slotId: 'slot-101-2',
    nowMs: now,
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'OWN_OFFER');
  assert.match(res.message, /own skill offer/i);
});

test('TEST 4 & TEST 18: Try booking a slot taken by another learner -> blocked (one learner per slot)', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const res1 = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });
  assert.equal(res1.ok, true);

  const res2 = bookSession(res1.state, {
    learnerId: 'mem-priya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });
  assert.equal(res2.ok, false);
  assert.equal(res2.code, 'SLOT_TAKEN');
});

test('TEST 5: Hold 3 active bookings and try a fourth -> blocked due to booking limit', () => {
  const now = Date.now();
  let state = createInitialState(now);

  for (const [offerId, slotId] of [
    ['off-107', 'slot-107-1'],
    ['off-114', 'slot-114-1'],
    ['off-108', 'slot-108-1'],
  ]) {
    const res = bookSession(state, { learnerId: 'mem-maya', offerId, slotId, nowMs: now });
    assert.equal(res.ok, true);
    state = res.state;
  }

  const r4 = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-112',
    slotId: 'slot-112-1',
    nowMs: now,
  });
  assert.equal(r4.ok, false);
  assert.equal(r4.code, 'MAX_ACTIVE_BOOKINGS');
});

test('TEST 6: Overlapping session detection accounts for session duration (and allows back-to-back)', () => {
  const now = Date.now();
  const state = createInitialState(now);

  // Back-to-back should NOT overlap (14:00-14:30 vs 14:30-15:00)
  assert.equal(sessionsOverlap(now, 30, now + 30 * MIN, 30), false);
  // Partial overlap MUST overlap (14:00-15:00 vs 14:30-15:00)
  assert.equal(sessionsOverlap(now, 60, now + 30 * MIN, 30), true);

  const r1 = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-106',
    slotId: 'slot-106-2', // +26h, 60 min
    nowMs: now,
  });
  assert.equal(r1.ok, true);

  const r2 = bookSession(r1.state, {
    learnerId: 'mem-maya',
    offerId: 'off-110',
    slotId: 'slot-110-1', // +26h30m, 30 min
    nowMs: now,
  });
  assert.equal(r2.ok, false);
  assert.equal(r2.code, 'OVERLAPPING_SESSION');
});

test('TEST 7: Cancel a 3-credit session 5 hours before start -> full refund of 3 credits & slot freed', () => {
  const now = Date.now();
  const state = createInitialState(now);

  const booked = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });
  assert.equal(booked.ok, true);

  const cancelled = cancelSession(booked.state, {
    learnerId: 'mem-maya',
    bookingId: booked.booking.id,
    nowMs: now,
  });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.refundInfo.refundAmount, 3);
  assert.equal(cancelled.state.members.find((m) => m.id === 'mem-maya').balance, 10);

  // Duplicate cancel blocked
  const dupCancel = cancelSession(cancelled.state, {
    learnerId: 'mem-maya',
    bookingId: booked.booking.id,
    nowMs: now,
  });
  assert.equal(dupCancel.ok, false);
  assert.equal(dupCancel.code, 'ALREADY_CANCELLED');

  // Freed slot is bookable again
  const rebooked = bookSession(cancelled.state, {
    learnerId: 'mem-priya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });
  assert.equal(rebooked.ok, true);
});

test('TEST 8 & TEST 23: Cancel 3-credit session <2h before start -> floor(3/2)=1; odd/even rounding', () => {
  const now = Date.now();
  const state = createInitialState(now);

  const booked = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-109',
    slotId: 'slot-109-1', // +75 min
    nowMs: now,
  });
  assert.equal(booked.ok, true);

  const cancelled = cancelSession(booked.state, {
    learnerId: 'mem-maya',
    bookingId: booked.booking.id,
    nowMs: now,
  });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.refundInfo.refundAmount, 1);
  assert.equal(cancelled.state.members.find((m) => m.id === 'mem-maya').balance, 8);

  const oneHourLaterIso = new Date(now + 1 * HOUR).toISOString();
  assert.equal(calculateCancellationRefund(1, oneHourLaterIso, now).refundAmount, 0);
  assert.equal(calculateCancellationRefund(2, oneHourLaterIso, now).refundAmount, 1);
  assert.equal(calculateCancellationRefund(3, oneHourLaterIso, now).refundAmount, 1);
  assert.equal(calculateCancellationRefund(4, oneHourLaterIso, now).refundAmount, 2);
  assert.equal(calculateCancellationRefund(5, oneHourLaterIso, now).refundAmount, 2);
});

test('TEST 9: Try cancelling a Completed session -> blocked', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const res = cancelSession(state, {
    learnerId: 'mem-lucas',
    bookingId: 'BK-1004',
    nowMs: now,
  });
  assert.equal(res.ok, false);
  assert.equal(res.code, 'ALREADY_COMPLETED');
});

test('TEST 10: Try completing a session before its start time -> blocked', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const res = completeSession(state, {
    mentorId: 'mem-maya',
    bookingId: 'BK-1001',
    nowMs: now,
  });
  assert.equal(res.ok, false);
  assert.equal(res.code, 'BEFORE_START_TIME');
});

test('TEST 11 & TEST 22: Mentor completes session after start time -> balance increases + Earning tx, duplicate blocked', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const res = completeSession(state, {
    mentorId: 'mem-maya',
    bookingId: 'BK-1003',
    nowMs: now,
  });
  assert.equal(res.ok, true);
  assert.equal(res.state.members.find((m) => m.id === 'mem-maya').balance, 12);
  assert.equal(res.transaction.type, TRANSACTION_TYPES.EARNING);
  assert.equal(res.transaction.amount, 2);

  const dup = completeSession(res.state, {
    mentorId: 'mem-maya',
    bookingId: 'BK-1003',
    nowMs: now,
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.code, 'ALREADY_COMPLETED');
  assert.equal(verifyLedgerIntegrity(res.state).ok, true);
});

test('TEST 12: Try completing a Cancelled session -> blocked', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const booked = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });
  const cancelled = cancelSession(booked.state, {
    learnerId: 'mem-maya',
    bookingId: booked.booking.id,
    nowMs: now,
  });

  const res = completeSession(cancelled.state, {
    mentorId: 'mem-devon',
    bookingId: booked.booking.id,
    nowMs: now + 10 * HOUR,
  });
  assert.equal(res.ok, false);
  assert.equal(res.code, 'CANNOT_COMPLETE_CANCELLED');
});

test('TEST 13: Rate a completed session (1-5 int) -> updates average; invalid & duplicate ratings blocked', () => {
  const now = Date.now();
  const state = createInitialState(now);

  // Non-integer or out-of-range rating blocked
  const invalidScore = rateSession(state, {
    learnerId: 'mem-lucas',
    bookingId: 'BK-1007',
    score: 6,
    nowMs: now,
  });
  assert.equal(invalidScore.ok, false);
  assert.equal(invalidScore.code, 'INVALID_RATING');

  // Cannot rate a Booked session
  const notCompleted = rateSession(state, {
    learnerId: 'mem-devon',
    bookingId: 'BK-1001',
    score: 5,
    nowMs: now,
  });
  assert.equal(notCompleted.ok, false);
  assert.equal(notCompleted.code, 'NOT_COMPLETED');

  // Valid rating succeeds and updates average immediately
  const r1 = rateSession(state, {
    learnerId: 'mem-lucas',
    bookingId: 'BK-1007',
    score: 5,
    comment: 'Great pitch workshop',
    nowMs: now,
  });
  assert.equal(r1.ok, true);
  const stats = getOfferRatingStats('off-109', r1.state.ratings);
  assert.equal(stats.averageRating, 5);
  assert.equal(stats.ratingCount, 1);

  // Duplicate rating blocked
  const r2 = rateSession(r1.state, {
    learnerId: 'mem-lucas',
    bookingId: 'BK-1007',
    score: 2,
    nowMs: now,
  });
  assert.equal(r2.ok, false);
  assert.equal(r2.code, 'DUPLICATE_RATING');
});

test('TEST 14: Offer creation rejects empty title, invalid category/level/duration, out-of-range cost, empty/past slots', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const validFuture = [new Date(now + 24 * HOUR).toISOString()];

  assert.equal(
    createOffer(
      state,
      {
        mentorId: 'mem-maya',
        title: '   ',
        category: 'Programming & Web',
        level: 'Beginner',
        duration: 60,
        creditCost: 3,
        slotTimes: validFuture,
      },
      now
    ).field,
    'title'
  );

  assert.equal(
    createOffer(
      state,
      {
        mentorId: 'mem-maya',
        title: 'Valid Title',
        category: 'Nonexistent Category',
        level: 'Beginner',
        duration: 60,
        creditCost: 3,
        slotTimes: validFuture,
      },
      now
    ).field,
    'category'
  );

  assert.equal(
    createOffer(
      state,
      {
        mentorId: 'mem-maya',
        title: 'Valid Title',
        category: 'Programming & Web',
        level: 'Expert',
        duration: 60,
        creditCost: 3,
        slotTimes: validFuture,
      },
      now
    ).field,
    'level'
  );

  assert.equal(
    createOffer(
      state,
      {
        mentorId: 'mem-maya',
        title: 'Valid Title',
        category: 'Programming & Web',
        level: 'Beginner',
        duration: 45,
        creditCost: 3,
        slotTimes: validFuture,
      },
      now
    ).field,
    'duration'
  );

  assert.equal(
    createOffer(
      state,
      {
        mentorId: 'mem-maya',
        title: 'Valid Title',
        category: 'Programming & Web',
        level: 'Beginner',
        duration: 60,
        creditCost: 0,
        slotTimes: validFuture,
      },
      now
    ).field,
    'creditCost'
  );

  assert.equal(
    createOffer(
      state,
      {
        mentorId: 'mem-maya',
        title: 'Valid Title',
        category: 'Programming & Web',
        level: 'Beginner',
        duration: 60,
        creditCost: 3,
        slotTimes: [],
      },
      now
    ).field,
    'slots'
  );

  assert.equal(
    createOffer(
      state,
      {
        mentorId: 'mem-maya',
        title: 'Valid Title',
        category: 'Programming & Web',
        level: 'Beginner',
        duration: 60,
        creditCost: 3,
        slotTimes: [new Date(now - 10 * MIN).toISOString()],
      },
      now
    ).field,
    'slots'
  );

  const created = createOffer(
    state,
    {
      mentorId: 'mem-maya',
      title: 'Docker & Containers',
      category: 'Programming & Web',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slotTimes: validFuture,
    },
    now
  );
  assert.equal(created.ok, true);

  // Slot management on own offer
  const added = addSlotToOffer(created.state, {
    mentorId: 'mem-maya',
    offerId: created.offer.id,
    startTime: new Date(now + 48 * HOUR).toISOString(),
    nowMs: now,
  });
  assert.equal(added.ok, true);
  const removed = removeSlotFromOffer(added.state, {
    mentorId: 'mem-maya',
    offerId: created.offer.id,
    slotId: added.slot.id,
  });
  assert.equal(removed.ok, true);
});

test('TEST 15: Persistence round-trip, malformed recovery, and Reset Demo restores complete initial dataset', () => {
  const now = Date.now();
  const storage = createMemoryStorage();
  const initial = loadStateFromStorage(storage, now).state;

  const booked = bookSession(initial, {
    learnerId: 'mem-maya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });
  assert.equal(booked.ok, true);
  saveStateToStorage(booked.state, storage);

  const reloaded = loadStateFromStorage(storage, now);
  assert.equal(reloaded.recoveredFromError, false);
  assert.equal(reloaded.state.members.find((m) => m.id === 'mem-maya').balance, 7);
  assert.equal(reloaded.state.bookings.some((b) => b.id === booked.booking.id), true);

  storage.setItem('skillswap_platform_state_v1', '{bad-json');
  const recovered = loadStateFromStorage(storage, now);
  assert.equal(recovered.recoveredFromError, true);
  assert.equal(recovered.state.members.find((m) => m.id === 'mem-maya').balance, 10);

  const reset = resetStorageState(storage, now);
  assert.equal(reset.members.find((m) => m.id === 'mem-maya').balance, 10);
  assert.equal(reset.offers.length, 14);
});

test('TEST 16: Marketplace search (title & mentor), category filter, level filter, and sorting work together', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const membersById = Object.fromEntries(state.members.map((m) => [m.id, m]));

  const byMentorAndFilters = filterAndSortOffers(
    state.offers,
    membersById,
    state.ratings,
    {
      search: 'Priya',
      category: 'Data & AI',
      level: 'Advanced',
      sortBy: 'cost-asc',
    },
    now
  );
  assert.equal(byMentorAndFilters.length, 1);
  assert.equal(byMentorAndFilters[0].offer.id, 'off-105');

  const byTitleAndFilters = filterAndSortOffers(
    state.offers,
    membersById,
    state.ratings,
    {
      search: 'React',
      category: 'Programming & Web',
      level: 'Intermediate',
      sortBy: 'rating-desc',
    },
    now
  );
  assert.equal(byTitleAndFilters.length, 1);
  assert.equal(byTitleAndFilters[0].offer.id, 'off-101');

  const sortedByCostDesc = filterAndSortOffers(
    state.offers,
    membersById,
    state.ratings,
    { category: 'Programming & Web', sortBy: 'cost-desc' },
    now
  );
  assert.ok(sortedByCostDesc.length >= 2);
  assert.ok(sortedByCostDesc[0].offer.creditCost >= sortedByCostDesc[1].offer.creditCost);
});

test('TEST 17: Fully Booked offers are flagged and cannot be booked', () => {
  const now = Date.now();
  const state = createInitialState(now);
  const off104 = state.offers.find((o) => o.id === 'off-104');
  assert.equal(isOfferFullyBooked(off104, now), true);

  const res = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-104',
    slotId: 'slot-104-1',
    nowMs: now,
  });
  assert.equal(res.ok, false);
  assert.equal(res.code, 'FULLY_BOOKED');
});

test('TEST 19, 20, 24: Past slots blocked, member isolation preserved, ledger reconciles after mixed ops', () => {
  const now = Date.now();
  let state = createInitialState(now);

  const offerWithPast = {
    ...state.offers[5],
    slots: [
      ...state.offers[5].slots,
      { id: 'slot-past-test', startTime: new Date(now - 5 * MIN).toISOString(), bookedByBookingId: null },
    ],
  };
  state = {
    ...state,
    offers: state.offers.map((o) => (o.id === offerWithPast.id ? offerWithPast : o)),
  };

  const pastAttempt = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: offerWithPast.id,
    slotId: 'slot-past-test',
    nowMs: now,
  });
  assert.equal(pastAttempt.ok, false);
  assert.equal(pastAttempt.code, 'PAST_SLOT');

  const b1 = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });
  state = b1.state;
  const c1 = completeSession(state, {
    mentorId: 'mem-maya',
    bookingId: 'BK-1003',
    nowMs: now,
  });
  state = c1.state;

  const integrity = verifyLedgerIntegrity(state);
  assert.equal(integrity.ok, true, integrity.issues.join('; '));
  assert.equal(state.members.find((m) => m.id === 'mem-maya').balance, 9);
  assert.equal(state.members.find((m) => m.id === 'mem-devon').balance, 4);
  assert.equal(
    state.bookings.filter((b) => b.learnerId === 'mem-maya' && b.status === BOOKING_STATUSES.BOOKED).length,
    1
  );
});

test('Phase 7 & 8 Exact Boundaries: 2h refund threshold, exact start completion, and full learner-mentor reconciliation', () => {
  const now = Date.now();
  const state = createInitialState(now);

  // Exact 2-hour cancellation boundary
  const startIso = new Date(now + 2 * HOUR).toISOString();
  assert.equal(calculateCancellationRefund(3, startIso, now).refundAmount, 3, 'Exactly 2h before -> 100%');
  assert.equal(calculateCancellationRefund(3, startIso, now - 1).refundAmount, 3, '>2h before -> 100%');
  assert.equal(calculateCancellationRefund(3, startIso, now + 1).refundAmount, 1, '<2h before -> floor(3/2)=1');
  assert.equal(calculateCancellationRefund(5, startIso, now + 1).refundAmount, 2, '<2h before -> floor(5/2)=2');

  // Exact start time completion boundary on BK-1001 (+4h)
  const bk1001Start = Date.parse(state.bookings.find((b) => b.id === 'BK-1001').startTime);
  assert.equal(
    completeSession(state, { mentorId: 'mem-maya', bookingId: 'BK-1001', nowMs: bk1001Start - 1 }).ok,
    false,
    '1ms before start must be blocked'
  );
  const exactStart = completeSession(state, {
    mentorId: 'mem-maya',
    bookingId: 'BK-1001',
    nowMs: bk1001Start,
  });
  assert.equal(exactStart.ok, true, 'At exact start time completion is allowed');
  assert.equal(exactStart.state.members.find((m) => m.id === 'mem-maya').balance, 13);

  // Cancelled booking slot cannot be re-completed; cancelling frees active booking count
  let s = createInitialState(now);
  const b1 = bookSession(s, { learnerId: 'mem-maya', offerId: 'off-107', slotId: 'slot-107-1', nowMs: now });
  const b2 = bookSession(b1.state, { learnerId: 'mem-maya', offerId: 'off-114', slotId: 'slot-114-1', nowMs: now });
  const b3 = bookSession(b2.state, { learnerId: 'mem-maya', offerId: 'off-108', slotId: 'slot-108-1', nowMs: now });
  s = b3.state;
  // Cancel one of the 3 active bookings -> now 2 active, so a 4th booking succeeds
  const c = cancelSession(s, { learnerId: 'mem-maya', bookingId: b1.booking.id, nowMs: now });
  s = c.state;
  const b4 = bookSession(s, { learnerId: 'mem-maya', offerId: 'off-112', slotId: 'slot-112-1', nowMs: now });
  assert.equal(b4.ok, true, 'Cancelled bookings must not count toward the 3-booking cap');
  assert.equal(verifyLedgerIntegrity(b4.state).ok, true);
});

test('Phase 13 Real-Data Insights: recommendations, leaderboard, schedule grouping, and CSV export', () => {
  const now = Date.now();
  let state = createInitialState(now);

  // Maya has 0 learner bookings initially -> 0 recommendations
  assert.equal(getRecommendedOffers(state, 'mem-maya', now).length, 0);

  // Book Data & AI offer -> recommendations surface other open Data & AI offers
  const booked = bookSession(state, {
    learnerId: 'mem-maya',
    offerId: 'off-106',
    slotId: 'slot-106-1',
    nowMs: now,
  });
  state = booked.state;
  const recs = getRecommendedOffers(state, 'mem-maya', now);
  assert.ok(recs.length >= 1);
  assert.ok(recs.every((r) => r.offer.category === 'Data & AI' && r.offer.mentorId !== 'mem-maya'));

  // Leaderboard reflects real completed bookings
  const board = getMentorLeaderboard(state);
  assert.equal(board.length, state.members.length);
  assert.ok(board[0].completedSessions >= board[1].completedSessions);

  // Schedule groups upcoming bookings by local date
  const mayaBookings = state.bookings.filter((b) => b.learnerId === 'mem-maya');
  const grouped = groupUpcomingBookingsByDate(mayaBookings, now);
  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].items[0].id, booked.booking.id);

  // CSV export includes header and booking row
  const maya = state.members.find((m) => m.id === 'mem-maya');
  const mayaTx = state.transactions.filter((tx) => tx.memberId === 'mem-maya');
  const csv = generateWalletCsv(maya, mayaTx);
  assert.match(csv, /^Transaction ID,Member,Date \(Local\),Type,Booking ID,Amount \(Credits\),Description/);
  assert.match(csv, new RegExp(booked.booking.id));
});

test('Submission config displays student name, roll number 2601070060, and primary email', () => {
  assert.equal(SUBMISSION_INFO.studentName, 'Krishna Mohan Mishra');
  assert.equal(SUBMISSION_INFO.studentRollNumber, '2601070060');
  assert.equal(SUBMISSION_INFO.studentEmail, 'krishna.mishra.sot26@pwioi.com');
});
