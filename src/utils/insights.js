import { BOOKING_STATUSES } from './constants.js';
import { formatDateTimeLocal, getLocalDateKey, toMs } from './dateTime.js';
import { getOfferRatingStats, getOpenSlots } from './skillSwapEngine.js';

/**
 * Recommends open non-own offers in categories the member has previously booked.
 * Returns [] if the member has no prior booking history.
 */
export function getRecommendedOffers(state, memberId, nowMs = Date.now(), limit = 3) {
  const learnerBookings = state.bookings.filter((b) => b.learnerId === memberId);
  if (learnerBookings.length === 0) return [];

  const categoryCounts = new Map();
  for (const b of learnerBookings) {
    categoryCounts.set(b.category, (categoryCounts.get(b.category) || 0) + 1);
  }

  return state.offers
    .filter((offer) => {
      if (offer.mentorId === memberId) return false;
      if (!categoryCounts.has(offer.category)) return false;
      return getOpenSlots(offer, nowMs).length > 0;
    })
    .map((offer) => ({
      offer,
      categoryFrequency: categoryCounts.get(offer.category) || 0,
      ...getOfferRatingStats(offer.id, state.ratings),
      openSlotsCount: getOpenSlots(offer, nowMs).length,
    }))
    .sort((a, b) => {
      if (b.categoryFrequency !== a.categoryFrequency) {
        return b.categoryFrequency - a.categoryFrequency;
      }
      if (b.averageRating !== a.averageRating) {
        return b.averageRating - a.averageRating;
      }
      return a.offer.creditCost - b.offer.creditCost;
    })
    .slice(0, limit);
}

/**
 * Computes mentor leaderboard strictly from Completed bookings and submitted ratings.
 */
export function getMentorLeaderboard(state) {
  const statsMap = new Map();

  for (const member of state.members) {
    statsMap.set(member.id, {
      member,
      completedSessions: 0,
      ratingSum: 0,
      ratingCount: 0,
    });
  }

  for (const booking of state.bookings) {
    if (booking.status === BOOKING_STATUSES.COMPLETED) {
      const entry = statsMap.get(booking.mentorId);
      if (entry) entry.completedSessions += 1;
    }
  }

  for (const rating of state.ratings) {
    const entry = statsMap.get(rating.mentorId);
    if (entry) {
      entry.ratingSum += rating.score;
      entry.ratingCount += 1;
    }
  }

  return Array.from(statsMap.values())
    .map((entry) => ({
      memberId: entry.member.id,
      name: entry.member.name,
      major: entry.member.major,
      completedSessions: entry.completedSessions,
      ratingCount: entry.ratingCount,
      averageRating:
        entry.ratingCount > 0
          ? Math.round((entry.ratingSum / entry.ratingCount) * 10) / 10
          : 0,
    }))
    .sort((a, b) => {
      if (b.completedSessions !== a.completedSessions) {
        return b.completedSessions - a.completedSessions;
      }
      return b.averageRating - a.averageRating;
    });
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateWalletCsv(member, transactions) {
  const sorted = [...transactions].sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  const header = [
    'Transaction ID',
    'Member',
    'Date (Local)',
    'Type',
    'Booking ID',
    'Amount (Credits)',
    'Description',
  ];
  const rows = sorted.map((tx) => [
    tx.id,
    member.name,
    formatDateTimeLocal(tx.createdAt),
    tx.type,
    tx.bookingId,
    tx.amount > 0 ? `+${tx.amount}` : String(tx.amount),
    tx.description,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function groupUpcomingBookingsByDate(bookings, nowMs = Date.now()) {
  const upcoming = bookings
    .filter((b) => b.status === BOOKING_STATUSES.BOOKED && toMs(b.startTime) >= nowMs - 60 * 60 * 1000)
    .sort((a, b) => toMs(a.startTime) - toMs(b.startTime));

  const groups = [];
  const byKey = new Map();
  for (const booking of upcoming) {
    const key = getLocalDateKey(booking.startTime);
    if (!byKey.has(key)) {
      const group = { dateKey: key, sampleIso: booking.startTime, items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    byKey.get(key).items.push(booking);
  }
  return groups;
}
