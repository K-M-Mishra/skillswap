import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  loadStateFromStorage,
  resetStorageState,
  saveStateToStorage,
} from '../services/storage.js';
import {
  addSlotToOffer,
  bookSession,
  cancelSession,
  completeSession,
  createOffer,
  rateSession,
  removeSlotFromOffer,
  verifyLedgerIntegrity,
} from '../utils/skillSwapEngine.js';

const SkillSwapContext = createContext(null);

export function SkillSwapProvider({ children }) {
  const [initResult] = useState(() => loadStateFromStorage());
  const [state, setState] = useState(initResult.state);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [notification, setNotification] = useState(() =>
    initResult.recoveredFromError
      ? {
          type: 'warning',
          message: 'Saved browser data was malformed or incomplete, so SkillSwap restored the default demo dataset.',
        }
      : null
  );

  // Keep current time fresh every 30 seconds for live slot expiry & completion readiness
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Persist every state change immediately
  useEffect(() => {
    saveStateToStorage(state);
  }, [state]);

  const dismissNotification = useCallback(() => {
    setNotification(null);
  }, []);

  const showNotification = useCallback((type, message) => {
    setNotification({ type, message, timestamp: Date.now() });
  }, []);

  const currentMember = useMemo(
    () => state.members.find((m) => m.id === state.currentMemberId) || state.members[0],
    [state.members, state.currentMemberId]
  );

  const membersById = useMemo(() => {
    const map = {};
    for (const m of state.members) {
      map[m.id] = m;
    }
    return map;
  }, [state.members]);

  const ledgerIntegrity = useMemo(() => verifyLedgerIntegrity(state), [state]);

  const switchMember = useCallback(
    (memberId) => {
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return;
      setState((prev) => ({ ...prev, currentMemberId: memberId }));
      showNotification('info', `Switched active member to ${target.name} (${target.balance} credits).`);
    },
    [state.members, showNotification]
  );

  const performBookSession = useCallback(
    (offerId, slotId) => {
      const currentTime = Date.now();
      setNowMs(currentTime);
      const result = bookSession(state, {
        learnerId: state.currentMemberId,
        offerId,
        slotId,
        nowMs: currentTime,
      });
      if (!result.ok) {
        showNotification('error', result.message);
        return result;
      }
      setState(result.state);
      showNotification(
        'success',
        `Booking confirmed (${result.booking.id})! ${result.booking.creditCost} credit${
          result.booking.creditCost === 1 ? '' : 's'
        } deducted from your wallet.`
      );
      return result;
    },
    [state, showNotification]
  );

  const performCancelSession = useCallback(
    (bookingId) => {
      const currentTime = Date.now();
      setNowMs(currentTime);
      const result = cancelSession(state, {
        learnerId: state.currentMemberId,
        bookingId,
        nowMs: currentTime,
      });
      if (!result.ok) {
        showNotification('error', result.message);
        return result;
      }
      setState(result.state);
      const { refundAmount, refundPercentage } = result.refundInfo;
      showNotification(
        'success',
        `Booking ${bookingId} cancelled (${refundPercentage}% refund: +${refundAmount} credit${
          refundAmount === 1 ? '' : 's'
        }). The time slot is now open again.`
      );
      return result;
    },
    [state, showNotification]
  );

  const performCompleteSession = useCallback(
    (bookingId) => {
      const currentTime = Date.now();
      setNowMs(currentTime);
      const result = completeSession(state, {
        mentorId: state.currentMemberId,
        bookingId,
        nowMs: currentTime,
      });
      if (!result.ok) {
        showNotification('error', result.message);
        return result;
      }
      setState(result.state);
      showNotification(
        'success',
        `Session ${bookingId} marked Completed! +${result.transaction.amount} credit${
          result.transaction.amount === 1 ? '' : 's'
        } added to your wallet.`
      );
      return result;
    },
    [state, showNotification]
  );

  const performRateSession = useCallback(
    (bookingId, score, comment) => {
      const currentTime = Date.now();
      const result = rateSession(state, {
        learnerId: state.currentMemberId,
        bookingId,
        score,
        comment,
        nowMs: currentTime,
      });
      if (!result.ok) {
        showNotification('error', result.message);
        return result;
      }
      setState(result.state);
      showNotification(
        'success',
        `Thank you! Your ${score}-star rating for ${bookingId} has updated the mentor's average rating.`
      );
      return result;
    },
    [state, showNotification]
  );

  const performCreateOffer = useCallback(
    (offerInput) => {
      const currentTime = Date.now();
      setNowMs(currentTime);
      const result = createOffer(
        state,
        { ...offerInput, mentorId: state.currentMemberId },
        currentTime
      );
      if (!result.ok) {
        showNotification('error', result.message);
        return result;
      }
      setState(result.state);
      showNotification(
        'success',
        `Skill offer "${result.offer.title}" published to the Marketplace with ${result.offer.slots.length} open slot${
          result.offer.slots.length === 1 ? '' : 's'
        }.`
      );
      return result;
    },
    [state, showNotification]
  );

  const performAddSlot = useCallback(
    (offerId, startTime) => {
      const currentTime = Date.now();
      setNowMs(currentTime);
      const result = addSlotToOffer(state, {
        mentorId: state.currentMemberId,
        offerId,
        startTime,
        nowMs: currentTime,
      });
      if (!result.ok) {
        showNotification('error', result.message);
        return result;
      }
      setState(result.state);
      showNotification('success', 'New future time slot added to your offer.');
      return result;
    },
    [state, showNotification]
  );

  const performRemoveSlot = useCallback(
    (offerId, slotId) => {
      const result = removeSlotFromOffer(state, {
        mentorId: state.currentMemberId,
        offerId,
        slotId,
      });
      if (!result.ok) {
        showNotification('error', result.message);
        return result;
      }
      setState(result.state);
      showNotification('info', 'Unbooked time slot removed.');
      return result;
    },
    [state, showNotification]
  );

  const performResetDemo = useCallback(() => {
    const currentTime = Date.now();
    setNowMs(currentTime);
    const fresh = resetStorageState(globalThis.localStorage, currentTime);
    setState(fresh);
    showNotification(
      'info',
      'Demo data restored to original starting state (all members, wallets, offers, bookings, and ratings reset).'
    );
  }, [showNotification]);

  const value = {
    state,
    nowMs,
    currentMember,
    membersById,
    ledgerIntegrity,
    notification,
    dismissNotification,
    showNotification,
    switchMember,
    performBookSession,
    performCancelSession,
    performCompleteSession,
    performRateSession,
    performCreateOffer,
    performAddSlot,
    performRemoveSlot,
    performResetDemo,
  };

  return <SkillSwapContext.Provider value={value}>{children}</SkillSwapContext.Provider>;
}

export function useSkillSwap() {
  const ctx = useContext(SkillSwapContext);
  if (!ctx) {
    throw new Error('useSkillSwap must be used within a SkillSwapProvider');
  }
  return ctx;
}
