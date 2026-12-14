import {
  BOOKING_STATUSES,
  CANCELLATION_FULL_REFUND_HOURS,
  CATEGORIES,
  DURATIONS,
  LEVELS,
  MAX_ACTIVE_BOOKINGS,
  MAX_CREDIT_COST,
  MIN_CREDIT_COST,
  STARTING_CREDITS,
  TRANSACTION_TYPES,
} from './constants.js';
import { formatDateTimeLocal, toMs } from './dateTime.js';

const TWO_HOURS_MS = CANCELLATION_FULL_REFUND_HOURS * 60 * 60 * 1000;

export function reconcileMemberBalance(member, transactions) {
  const sum = transactions
    .filter((tx) => tx.memberId === member.id)
    .reduce((acc, tx) => acc + tx.amount, 0);
  return member.startingCredits + sum;
}

export function verifyLedgerIntegrity(state) {
  const issues = [];
  for (const member of state.members) {
    if (member.startingCredits !== STARTING_CREDITS) {
      issues.push(
        `Member ${member.name} has startingCredits ${member.startingCredits}, expected ${STARTING_CREDITS}.`
      );
    }
    const expected = reconcileMemberBalance(member, state.transactions);
    if (member.balance !== expected) {
      issues.push(
        `Member ${member.name} balance (${member.balance}) does not match ledger sum (${expected}).`
      );
    }
  }

  const txByTypeAndBooking = new Map();
  for (const tx of state.transactions) {
    const key = `${tx.type}:${tx.bookingId}`;
    const count = (txByTypeAndBooking.get(key) || 0) + 1;
    txByTypeAndBooking.set(key, count);
    if (count > 1) {
      issues.push(`Duplicate ${tx.type} transaction found for booking ${tx.bookingId}.`);
    }
  }

  for (const booking of state.bookings) {
    const offer = state.offers.find((o) => o.id === booking.offerId);
    if (offer && booking.status === BOOKING_STATUSES.BOOKED) {
      const slot = offer.slots.find((s) => s.id === booking.slotId);
      if (slot && slot.bookedByBookingId !== booking.id) {
        issues.push(`Active booking ${booking.id} is not linked to its slot ${booking.slotId}.`);
      }
    }
    if (offer && booking.status === BOOKING_STATUSES.CANCELLED) {
      const slot = offer.slots.find((s) => s.id === booking.slotId);
      if (slot && slot.bookedByBookingId === booking.id) {
        issues.push(`Cancelled booking ${booking.id} did not release slot ${booking.slotId}.`);
      }
    }
  }

  return { ok: issues.length === 0, issues };
}

export function getOfferRatingStats(offerId, ratings) {
  const offerRatings = ratings.filter((r) => r.offerId === offerId);
  const count = offerRatings.length;
  if (count === 0) {
    return { averageRating: 0, ratingCount: 0 };
  }
  const total = offerRatings.reduce((sum, r) => sum + r.score, 0);
  return {
    averageRating: Math.round((total / count) * 10) / 10,
    ratingCount: count,
  };
}

export function getOpenSlots(offer, nowMs = Date.now()) {
  return offer.slots
    .filter((slot) => !slot.bookedByBookingId && toMs(slot.startTime) > nowMs)
    .sort((a, b) => toMs(a.startTime) - toMs(b.startTime));
}

export function isOfferFullyBooked(offer, nowMs = Date.now()) {
  return getOpenSlots(offer, nowMs).length === 0;
}

export function sessionsOverlap(startAMs, durationAMins, startBMs, durationBMins) {
  const endAMs = startAMs + durationAMins * 60 * 1000;
  const endBMs = startBMs + durationBMins * 60 * 1000;
  return startAMs < endBMs && startBMs < endAMs;
}

export function validateBookSession(state, { learnerId, offerId, slotId, nowMs = Date.now() }) {
  const learner = state.members.find((m) => m.id === learnerId);
  if (!learner) {
    return { ok: false, code: 'INVALID_MEMBER', message: 'Selected learner account was not found.' };
  }

  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, code: 'INVALID_OFFER', message: 'The selected skill offer no longer exists.' };
  }

  const mentor = state.members.find((m) => m.id === offer.mentorId);
  if (!mentor) {
    return { ok: false, code: 'INVALID_MENTOR', message: 'Offer mentor account was not found.' };
  }

  // Restriction E: Own offer
  if (offer.mentorId === learnerId) {
    return {
      ok: false,
      code: 'OWN_OFFER',
      message: 'You cannot book your own skill offer.',
    };
  }

  // Restriction B: Unavailable slot (missing, already booked, or in the past)
  if (isOfferFullyBooked(offer, nowMs)) {
    return {
      ok: false,
      code: 'FULLY_BOOKED',
      message: 'This offer is Fully Booked with no available future time slots.',
    };
  }

  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return {
      ok: false,
      code: 'SLOT_NOT_FOUND',
      message: 'Please choose a valid available time slot.',
    };
  }

  if (slot.bookedByBookingId) {
    return {
      ok: false,
      code: 'SLOT_TAKEN',
      message: 'This time slot has already been booked by another learner.',
    };
  }

  const slotStartMs = toMs(slot.startTime);
  if (!Number.isFinite(slotStartMs) || slotStartMs <= nowMs) {
    return {
      ok: false,
      code: 'PAST_SLOT',
      message: 'This time slot is in the past and cannot be booked.',
    };
  }

  // Restriction A: Insufficient credits
  if (learner.balance < offer.creditCost) {
    return {
      ok: false,
      code: 'INSUFFICIENT_CREDITS',
      message: `Insufficient credits: "${offer.title}" costs ${offer.creditCost} credit${
        offer.creditCost === 1 ? '' : 's'
      }, but you only have ${learner.balance}.`,
    };
  }

  // Restriction C: Maximum active bookings (3)
  const activeLearnerBookings = state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === BOOKING_STATUSES.BOOKED
  );
  if (activeLearnerBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      code: 'MAX_ACTIVE_BOOKINGS',
      message: `Booking limit reached: you can hold at most ${MAX_ACTIVE_BOOKINGS} active Booked sessions at a time. Complete or cancel one before booking another.`,
    };
  }

  // Restriction D: Overlapping active sessions (accounting for duration)
  const conflicting = activeLearnerBookings.find((existing) => {
    const existingStartMs = toMs(existing.startTime);
    return sessionsOverlap(slotStartMs, offer.duration, existingStartMs, existing.duration);
  });

  if (conflicting) {
    return {
      ok: false,
      code: 'OVERLAPPING_SESSION',
      message: `Schedule conflict: this ${offer.duration}-minute slot overlaps your existing booking ${conflicting.id} ("${conflicting.skillTitle}" at ${formatDateTimeLocal(
        conflicting.startTime
      )}).`,
    };
  }

  return { ok: true, learner, mentor, offer, slot };
}

export function bookSession(state, { learnerId, offerId, slotId, nowMs = Date.now() }) {
  const validation = validateBookSession(state, { learnerId, offerId, slotId, nowMs });
  if (!validation.ok) {
    return validation;
  }

  const { learner, mentor, offer, slot } = validation;
  const nowIso = new Date(nowMs).toISOString();
  const bookingId = `BK-${state.nextBookingNumber}`;
  const txId = `TX-${state.nextTxNumber}`;

  const newBooking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId: learner.id,
    mentorId: mentor.id,
    skillTitle: offer.title,
    category: offer.category,
    duration: offer.duration,
    creditCost: offer.creditCost,
    startTime: slot.startTime,
    status: BOOKING_STATUSES.BOOKED,
    createdAt: nowIso,
    cancelledAt: null,
    completedAt: null,
    refundAmount: null,
    ratingId: null,
  };

  const newTx = {
    id: txId,
    memberId: learner.id,
    type: TRANSACTION_TYPES.BOOKING,
    amount: -offer.creditCost,
    bookingId,
    description: `Booked "${offer.title}" with ${mentor.name}`,
    createdAt: nowIso,
  };

  const nextTransactions = [newTx, ...state.transactions];
  const nextOffers = state.offers.map((o) =>
    o.id === offer.id
      ? {
          ...o,
          slots: o.slots.map((s) =>
            s.id === slot.id ? { ...s, bookedByBookingId: bookingId } : s
          ),
        }
      : o
  );
  const nextMembers = state.members.map((m) =>
    m.id === learner.id
      ? { ...m, balance: reconcileMemberBalance(m, nextTransactions) }
      : m
  );

  const nextState = {
    ...state,
    nextBookingNumber: state.nextBookingNumber + 1,
    nextTxNumber: state.nextTxNumber + 1,
    members: nextMembers,
    offers: nextOffers,
    bookings: [newBooking, ...state.bookings],
    transactions: nextTransactions,
  };

  return { ok: true, state: nextState, booking: newBooking, transaction: newTx };
}

export function calculateCancellationRefund(creditCost, startTimeIso, nowMs = Date.now()) {
  const startMs = toMs(startTimeIso);
  const msUntilStart = startMs - nowMs;
  const hoursUntilStart = msUntilStart / (60 * 60 * 1000);
  const isFullRefund = msUntilStart >= TWO_HOURS_MS;
  const refundAmount = isFullRefund ? creditCost : Math.floor(creditCost / 2);
  return {
    isFullRefund,
    refundAmount,
    refundPercentage: isFullRefund ? 100 : 50,
    hoursUntilStart,
  };
}

export function cancelSession(state, { learnerId, bookingId, nowMs = Date.now() }) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' };
  }
  if (booking.learnerId !== learnerId) {
    return {
      ok: false,
      code: 'NOT_BOOKING_LEARNER',
      message: 'Only the learner who booked this session can cancel it.',
    };
  }
  if (booking.status === BOOKING_STATUSES.COMPLETED) {
    return {
      ok: false,
      code: 'ALREADY_COMPLETED',
      message: `Cannot cancel ${booking.id}: Completed sessions cannot be cancelled.`,
    };
  }
  if (booking.status === BOOKING_STATUSES.CANCELLED) {
    return {
      ok: false,
      code: 'ALREADY_CANCELLED',
      message: `Cannot cancel ${booking.id}: this session is already Cancelled.`,
    };
  }
  const alreadyRefunded = state.transactions.some(
    (tx) => tx.bookingId === booking.id && tx.type === TRANSACTION_TYPES.REFUND
  );
  if (alreadyRefunded) {
    return {
      ok: false,
      code: 'DUPLICATE_REFUND',
      message: `Refund for ${booking.id} has already been recorded.`,
    };
  }

  const refundInfo = calculateCancellationRefund(booking.creditCost, booking.startTime, nowMs);
  const nowIso = new Date(nowMs).toISOString();
  const txId = `TX-${state.nextTxNumber}`;

  const refundTx = {
    id: txId,
    memberId: learnerId,
    type: TRANSACTION_TYPES.REFUND,
    amount: refundInfo.refundAmount,
    bookingId: booking.id,
    description: refundInfo.isFullRefund
      ? `100% refund for cancelling "${booking.skillTitle}" (>= 2h notice)`
      : `50% refund (floored) for cancelling "${booking.skillTitle}" (< 2h notice)`,
    createdAt: nowIso,
  };

  const nextTransactions = [refundTx, ...state.transactions];
  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? {
          ...b,
          status: BOOKING_STATUSES.CANCELLED,
          cancelledAt: nowIso,
          refundAmount: refundInfo.refundAmount,
        }
      : b
  );
  const nextOffers = state.offers.map((o) =>
    o.id === booking.offerId
      ? {
          ...o,
          slots: o.slots.map((s) =>
            s.id === booking.slotId ? { ...s, bookedByBookingId: null } : s
          ),
        }
      : o
  );
  const nextMembers = state.members.map((m) =>
    m.id === learnerId
      ? { ...m, balance: reconcileMemberBalance(m, nextTransactions) }
      : m
  );

  const nextState = {
    ...state,
    nextTxNumber: state.nextTxNumber + 1,
    members: nextMembers,
    offers: nextOffers,
    bookings: nextBookings,
    transactions: nextTransactions,
  };

  return {
    ok: true,
    state: nextState,
    booking: nextBookings.find((b) => b.id === booking.id),
    transaction: refundTx,
    refundInfo,
  };
}

export function completeSession(state, { mentorId, bookingId, nowMs = Date.now() }) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' };
  }
  if (booking.mentorId !== mentorId) {
    return {
      ok: false,
      code: 'NOT_MENTOR',
      message: 'Only the mentor of this offer can mark the session completed.',
    };
  }
  if (booking.status === BOOKING_STATUSES.CANCELLED) {
    return {
      ok: false,
      code: 'CANNOT_COMPLETE_CANCELLED',
      message: `Cannot complete ${booking.id}: Cancelled sessions cannot be completed.`,
    };
  }
  if (booking.status === BOOKING_STATUSES.COMPLETED) {
    return {
      ok: false,
      code: 'ALREADY_COMPLETED',
      message: `Session ${booking.id} is already Completed and credits have already been awarded.`,
    };
  }

  const startMs = toMs(booking.startTime);
  if (!Number.isFinite(startMs) || nowMs < startMs) {
    return {
      ok: false,
      code: 'BEFORE_START_TIME',
      message: `Cannot complete ${booking.id} before its scheduled start time (${formatDateTimeLocal(
        booking.startTime
      )}).`,
    };
  }

  const alreadyEarned = state.transactions.some(
    (tx) => tx.bookingId === booking.id && tx.type === TRANSACTION_TYPES.EARNING
  );
  if (alreadyEarned) {
    return {
      ok: false,
      code: 'DUPLICATE_EARNING',
      message: `Earnings for ${booking.id} have already been credited.`,
    };
  }

  const learner = state.members.find((m) => m.id === booking.learnerId);
  const nowIso = new Date(nowMs).toISOString();
  const txId = `TX-${state.nextTxNumber}`;

  const earningTx = {
    id: txId,
    memberId: mentorId,
    type: TRANSACTION_TYPES.EARNING,
    amount: booking.creditCost,
    bookingId: booking.id,
    description: `Earned credits for teaching "${booking.skillTitle}" to ${
      learner ? learner.name : 'learner'
    }`,
    createdAt: nowIso,
  };

  const nextTransactions = [earningTx, ...state.transactions];
  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id
      ? { ...b, status: BOOKING_STATUSES.COMPLETED, completedAt: nowIso }
      : b
  );
  const nextMembers = state.members.map((m) =>
    m.id === mentorId
      ? { ...m, balance: reconcileMemberBalance(m, nextTransactions) }
      : m
  );

  const nextState = {
    ...state,
    nextTxNumber: state.nextTxNumber + 1,
    members: nextMembers,
    bookings: nextBookings,
    transactions: nextTransactions,
  };

  return {
    ok: true,
    state: nextState,
    booking: nextBookings.find((b) => b.id === booking.id),
    transaction: earningTx,
  };
}

export function rateSession(state, { learnerId, bookingId, score, comment = '', nowMs = Date.now() }) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, code: 'BOOKING_NOT_FOUND', message: 'Booking not found.' };
  }
  if (booking.learnerId !== learnerId) {
    return {
      ok: false,
      code: 'NOT_LEARNER',
      message: 'Only the learner who attended this session can rate it.',
    };
  }
  if (booking.status !== BOOKING_STATUSES.COMPLETED) {
    return {
      ok: false,
      code: 'NOT_COMPLETED',
      message: 'You can only rate a session after its status becomes Completed.',
    };
  }
  const existingRating = state.ratings.find((r) => r.bookingId === booking.id);
  if (booking.ratingId || existingRating) {
    return {
      ok: false,
      code: 'DUPLICATE_RATING',
      message: `Session ${booking.id} has already been rated. Only one rating per completed session is allowed.`,
    };
  }

  const numericScore = Number(score);
  if (!Number.isInteger(numericScore) || numericScore < 1 || numericScore > 5) {
    return {
      ok: false,
      code: 'INVALID_RATING',
      message: 'Rating must be an integer between 1 and 5.',
    };
  }

  const ratingId = `RT-${state.nextRatingNumber}`;
  const nowIso = new Date(nowMs).toISOString();
  const newRating = {
    id: ratingId,
    offerId: booking.offerId,
    bookingId: booking.id,
    learnerId,
    mentorId: booking.mentorId,
    score: numericScore,
    comment: String(comment || '').trim(),
    createdAt: nowIso,
  };

  const nextBookings = state.bookings.map((b) =>
    b.id === booking.id ? { ...b, ratingId } : b
  );
  const nextRatings = [newRating, ...state.ratings];

  const nextState = {
    ...state,
    nextRatingNumber: state.nextRatingNumber + 1,
    bookings: nextBookings,
    ratings: nextRatings,
  };

  return { ok: true, state: nextState, rating: newRating };
}

export function validateCreateOffer(
  { title, category, level, duration, creditCost, slotTimes },
  nowMs = Date.now()
) {
  const trimmedTitle = String(title || '').trim();
  if (!trimmedTitle) {
    return { ok: false, field: 'title', message: 'Skill title is required.' };
  }
  if (trimmedTitle.length < 3) {
    return { ok: false, field: 'title', message: 'Skill title must be at least 3 characters.' };
  }
  if (!CATEGORIES.includes(category)) {
    return { ok: false, field: 'category', message: 'Please select a valid category.' };
  }
  if (!LEVELS.includes(level)) {
    return { ok: false, field: 'level', message: 'Level must be Beginner, Intermediate, or Advanced.' };
  }
  const numericDuration = Number(duration);
  if (!DURATIONS.includes(numericDuration)) {
    return { ok: false, field: 'duration', message: 'Duration must be 30 or 60 minutes.' };
  }
  const numericCost = Number(creditCost);
  if (
    !Number.isInteger(numericCost) ||
    numericCost < MIN_CREDIT_COST ||
    numericCost > MAX_CREDIT_COST
  ) {
    return {
      ok: false,
      field: 'creditCost',
      message: `Credit cost must be a whole number between ${MIN_CREDIT_COST} and ${MAX_CREDIT_COST}.`,
    };
  }

  if (!Array.isArray(slotTimes) || slotTimes.length === 0) {
    return {
      ok: false,
      field: 'slots',
      message: 'Please add at least one future available time slot.',
    };
  }

  const normalizedSlots = [];
  const seenMs = new Set();
  for (const rawTime of slotTimes) {
    const ms = toMs(rawTime);
    if (!Number.isFinite(ms)) {
      return { ok: false, field: 'slots', message: 'One or more time slots have an invalid date/time.' };
    }
    if (ms <= nowMs) {
      return {
        ok: false,
        field: 'slots',
        message: 'Past time slots cannot be added. All slots must be in the future.',
      };
    }
    if (seenMs.has(ms)) {
      return { ok: false, field: 'slots', message: 'Duplicate time slots are not allowed.' };
    }
    seenMs.add(ms);
    normalizedSlots.push(new Date(ms).toISOString());
  }

  normalizedSlots.sort((a, b) => toMs(a) - toMs(b));

  return {
    ok: true,
    cleaned: {
      title: trimmedTitle,
      category,
      level,
      duration: numericDuration,
      creditCost: numericCost,
      slotTimes: normalizedSlots,
    },
  };
}

export function createOffer(state, input, nowMs = Date.now()) {
  const mentor = state.members.find((m) => m.id === input.mentorId);
  if (!mentor) {
    return { ok: false, message: 'Mentor account not found.' };
  }

  const validation = validateCreateOffer(input, nowMs);
  if (!validation.ok) {
    return validation;
  }

  const { cleaned } = validation;
  const offerId = `off-${state.nextOfferNumber}`;
  const nowIso = new Date(nowMs).toISOString();

  const newOffer = {
    id: offerId,
    mentorId: mentor.id,
    title: cleaned.title,
    category: cleaned.category,
    level: cleaned.level,
    duration: cleaned.duration,
    creditCost: cleaned.creditCost,
    description: String(input.description || '').trim() || `Peer-led ${cleaned.level.toLowerCase()} session on ${cleaned.title}.`,
    slots: cleaned.slotTimes.map((iso, idx) => ({
      id: `slot-${state.nextOfferNumber}-${idx + 1}`,
      startTime: iso,
      bookedByBookingId: null,
    })),
    createdAt: nowIso,
  };

  const nextState = {
    ...state,
    nextOfferNumber: state.nextOfferNumber + 1,
    offers: [newOffer, ...state.offers],
  };

  return { ok: true, state: nextState, offer: newOffer };
}

export function addSlotToOffer(state, { mentorId, offerId, startTime, nowMs = Date.now() }) {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || offer.mentorId !== mentorId) {
    return { ok: false, message: 'Offer not found or you are not its mentor.' };
  }
  const ms = toMs(startTime);
  if (!Number.isFinite(ms)) {
    return { ok: false, message: 'Please enter a valid date and time.' };
  }
  if (ms <= nowMs) {
    return { ok: false, message: 'Past time slots cannot be added. Choose a future time.' };
  }
  const duplicate = offer.slots.some((s) => toMs(s.startTime) === ms);
  if (duplicate) {
    return { ok: false, message: 'This offer already has a slot at that exact time.' };
  }

  const newSlot = {
    id: `slot-${offer.id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    startTime: new Date(ms).toISOString(),
    bookedByBookingId: null,
  };

  const nextOffers = state.offers.map((o) =>
    o.id === offerId
      ? {
          ...o,
          slots: [...o.slots, newSlot].sort((a, b) => toMs(a.startTime) - toMs(b.startTime)),
        }
      : o
  );

  return { ok: true, state: { ...state, offers: nextOffers }, slot: newSlot };
}

export function removeSlotFromOffer(state, { mentorId, offerId, slotId }) {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer || offer.mentorId !== mentorId) {
    return { ok: false, message: 'Offer not found or you are not its mentor.' };
  }
  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return { ok: false, message: 'Slot not found.' };
  }
  if (slot.bookedByBookingId) {
    return { ok: false, message: 'Booked slots cannot be removed.' };
  }
  if (offer.slots.length <= 1) {
    return { ok: false, message: 'An offer must keep at least one time slot.' };
  }

  const nextOffers = state.offers.map((o) =>
    o.id === offerId
      ? { ...o, slots: o.slots.filter((s) => s.id !== slotId) }
      : o
  );

  return { ok: true, state: { ...state, offers: nextOffers } };
}

export function filterAndSortOffers(
  offers,
  membersById,
  ratings,
  { search = '', category = 'All', level = 'All', sortBy = 'recommended' } = {},
  nowMs = Date.now()
) {
  const query = search.trim().toLowerCase();

  const enriched = offers.map((offer) => {
    const mentor = membersById[offer.mentorId];
    const mentorName = mentor ? mentor.name : 'Unknown Mentor';
    const ratingStats = getOfferRatingStats(offer.id, ratings);
    const openSlots = getOpenSlots(offer, nowMs);
    return {
      offer,
      mentor,
      mentorName,
      ...ratingStats,
      openSlots,
      openSlotsCount: openSlots.length,
      isFullyBooked: openSlots.length === 0,
    };
  });

  const filtered = enriched.filter((item) => {
    if (category && category !== 'All' && item.offer.category !== category) {
      return false;
    }
    if (level && level !== 'All' && item.offer.level !== level) {
      return false;
    }
    if (query) {
      const titleMatch = item.offer.title.toLowerCase().includes(query);
      const mentorMatch = item.mentorName.toLowerCase().includes(query);
      if (!titleMatch && !mentorMatch) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'cost-asc':
        if (a.offer.creditCost !== b.offer.creditCost) {
          return a.offer.creditCost - b.offer.creditCost;
        }
        return b.averageRating - a.averageRating;
      case 'cost-desc':
        if (a.offer.creditCost !== b.offer.creditCost) {
          return b.offer.creditCost - a.offer.creditCost;
        }
        return b.averageRating - a.averageRating;
      case 'rating-desc':
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating;
        }
        return b.ratingCount - a.ratingCount;
      case 'rating-asc':
        // Unrated (0) or lowest rated first
        if (a.averageRating !== b.averageRating) {
          return a.averageRating - b.averageRating;
        }
        return a.ratingCount - b.ratingCount;
      default:
        // Open offers first, then highest rated, then lowest cost
        if (a.isFullyBooked !== b.isFullyBooked) {
          return a.isFullyBooked ? 1 : -1;
        }
        if (b.averageRating !== a.averageRating) {
          return b.averageRating - a.averageRating;
        }
        return a.offer.creditCost - b.offer.creditCost;
    }
  });

  return filtered;
}
