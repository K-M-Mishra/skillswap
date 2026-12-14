import { createInitialState } from '../data/seedData.js';
import { STORAGE_KEY } from '../utils/constants.js';
import { reconcileMemberBalance, verifyLedgerIntegrity } from '../utils/skillSwapEngine.js';

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Validates parsed storage payload and repairs or falls back safely if malformed.
 */
export function validateStoredState(raw) {
  if (!isPlainObject(raw)) {
    return { valid: false, reason: 'Storage payload is not an object.' };
  }
  const requiredArrays = ['members', 'offers', 'bookings', 'transactions', 'ratings'];
  for (const key of requiredArrays) {
    if (!Array.isArray(raw[key])) {
      return { valid: false, reason: `Missing or invalid "${key}" array.` };
    }
  }
  if (raw.members.length === 0) {
    return { valid: false, reason: 'Members list cannot be empty.' };
  }
  for (const m of raw.members) {
    if (
      !isPlainObject(m) ||
      typeof m.id !== 'string' ||
      typeof m.name !== 'string' ||
      typeof m.startingCredits !== 'number' ||
      typeof m.balance !== 'number'
    ) {
      return { valid: false, reason: 'Malformed member record in storage.' };
    }
  }
  for (const o of raw.offers) {
    if (
      !isPlainObject(o) ||
      typeof o.id !== 'string' ||
      typeof o.mentorId !== 'string' ||
      typeof o.title !== 'string' ||
      !Array.isArray(o.slots)
    ) {
      return { valid: false, reason: 'Malformed offer record in storage.' };
    }
  }
  for (const b of raw.bookings) {
    if (
      !isPlainObject(b) ||
      typeof b.id !== 'string' ||
      typeof b.offerId !== 'string' ||
      typeof b.learnerId !== 'string' ||
      typeof b.mentorId !== 'string' ||
      typeof b.status !== 'string'
    ) {
      return { valid: false, reason: 'Malformed booking record in storage.' };
    }
  }
  for (const tx of raw.transactions) {
    if (
      !isPlainObject(tx) ||
      typeof tx.id !== 'string' ||
      typeof tx.memberId !== 'string' ||
      typeof tx.type !== 'string' ||
      typeof tx.amount !== 'number'
    ) {
      return { valid: false, reason: 'Malformed transaction record in storage.' };
    }
  }

  const memberIds = new Set(raw.members.map((m) => m.id));
  const currentMemberId = memberIds.has(raw.currentMemberId)
    ? raw.currentMemberId
    : raw.members[0].id;

  const normalized = {
    version: Number(raw.version) || 1,
    currentMemberId,
    nextBookingNumber: Number.isInteger(raw.nextBookingNumber) ? raw.nextBookingNumber : 2000,
    nextOfferNumber: Number.isInteger(raw.nextOfferNumber) ? raw.nextOfferNumber : 500,
    nextTxNumber: Number.isInteger(raw.nextTxNumber) ? raw.nextTxNumber : 4000,
    nextRatingNumber: Number.isInteger(raw.nextRatingNumber) ? raw.nextRatingNumber : 5000,
    members: raw.members.map((m) => ({
      ...m,
      balance: reconcileMemberBalance(m, raw.transactions),
    })),
    offers: raw.offers,
    bookings: raw.bookings,
    transactions: raw.transactions,
    ratings: raw.ratings,
  };

  const integrity = verifyLedgerIntegrity(normalized);
  if (!integrity.ok) {
    return { valid: false, reason: integrity.issues.join(' ') };
  }

  return { valid: true, state: normalized };
}

export function loadStateFromStorage(storage = globalThis.localStorage, nowMs = Date.now()) {
  if (!storage) {
    return { state: createInitialState(nowMs), recoveredFromError: false };
  }
  try {
    const rawText = storage.getItem(STORAGE_KEY);
    if (!rawText) {
      const fresh = createInitialState(nowMs);
      saveStateToStorage(fresh, storage);
      return { state: fresh, recoveredFromError: false };
    }
    const parsed = JSON.parse(rawText);
    const validated = validateStoredState(parsed);
    if (!validated.valid) {
      const fresh = createInitialState(nowMs);
      saveStateToStorage(fresh, storage);
      return { state: fresh, recoveredFromError: true, reason: validated.reason };
    }
    return { state: validated.state, recoveredFromError: false };
  } catch (err) {
    const fresh = createInitialState(nowMs);
    saveStateToStorage(fresh, storage);
    return {
      state: fresh,
      recoveredFromError: true,
      reason: err instanceof Error ? err.message : 'Corrupted LocalStorage data.',
    };
  }
}

export function saveStateToStorage(state, storage = globalThis.localStorage) {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetStorageState(storage = globalThis.localStorage, nowMs = Date.now()) {
  const fresh = createInitialState(nowMs);
  saveStateToStorage(fresh, storage);
  return fresh;
}
