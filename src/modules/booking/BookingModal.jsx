import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  User,
  X,
} from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useSkillSwap } from '../../state/SkillSwapContext.jsx';
import {
  formatDateLocal,
  formatDateTimeLocal,
  formatRelativeTime,
  formatTimeLocal,
} from '../../utils/dateTime.js';
import {
  getOfferRatingStats,
  getOpenSlots,
  validateBookSession,
} from '../../utils/skillSwapEngine.js';

export function BookingModal({ offer, initialSlotId = null, onClose, onGoToSessions }) {
  const { state, nowMs, currentMember, membersById, performBookSession } = useSkillSwap();
  const [selectedSlotId, setSelectedSlotId] = useState(initialSlotId);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const liveOffer = useMemo(
    () => state.offers.find((o) => o.id === offer?.id) || offer,
    [state.offers, offer]
  );

  const openSlots = useMemo(
    () => (liveOffer ? getOpenSlots(liveOffer, nowMs) : []),
    [liveOffer, nowMs]
  );

  useEffect(() => {
    if (!confirmedBooking) {
      if (initialSlotId && openSlots.some((s) => s.id === initialSlotId)) {
        setSelectedSlotId(initialSlotId);
      } else if (openSlots.length > 0 && !openSlots.some((s) => s.id === selectedSlotId)) {
        setSelectedSlotId(openSlots[0].id);
      } else if (openSlots.length === 0) {
        setSelectedSlotId(null);
      }
    }
  }, [initialSlotId, openSlots, selectedSlotId, confirmedBooking]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!liveOffer) return null;

  const mentor = membersById[liveOffer.mentorId];
  const ratingStats = getOfferRatingStats(liveOffer.id, state.ratings);
  const selectedSlot = openSlots.find((s) => s.id === selectedSlotId) || null;

  const preCheck = selectedSlot
    ? validateBookSession(state, {
        learnerId: currentMember.id,
        offerId: liveOffer.id,
        slotId: selectedSlot.id,
        nowMs,
      })
    : null;

  const handleConfirm = () => {
    setErrorMsg('');
    if (!selectedSlotId) {
      setErrorMsg('Please select an available time slot first.');
      return;
    }
    const result = performBookSession(liveOffer.id, selectedSlotId);
    if (!result.ok) {
      setErrorMsg(result.message);
      return;
    }
    setConfirmedBooking(result.booking);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-card modal-card-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">
              {confirmedBooking ? 'Booking Confirmed' : 'Book Session'}
            </span>
            <h2 id="booking-modal-title" className="modal-title">
              {liveOffer.title}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close booking dialog"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {confirmedBooking ? (
          <div className="modal-body">
            <div className="confirmation-box">
              <div className="confirmation-icon-wrap" aria-hidden="true">
                <CheckCircle2 size={24} />
              </div>
              <h3>Session booked</h3>

              <dl className="summary-grid">
                <div>
                  <dt>Booking ID</dt>
                  <dd className="mono-id">{confirmedBooking.id}</dd>
                </div>
                <div>
                  <dt>Skill</dt>
                  <dd>{confirmedBooking.skillTitle}</dd>
                </div>
                <div>
                  <dt>Mentor</dt>
                  <dd>{mentor?.name || 'Mentor'}</dd>
                </div>
                <div>
                  <dt>Date</dt>
                  <dd>{formatDateLocal(confirmedBooking.startTime)}</dd>
                </div>
                <div>
                  <dt>Start Time</dt>
                  <dd>{formatTimeLocal(confirmedBooking.startTime)}</dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{confirmedBooking.duration} min</dd>
                </div>
                <div>
                  <dt>Credit Cost</dt>
                  <dd className="tabular-nums text-rose">-{confirmedBooking.creditCost} cr</dd>
                </div>
                <div>
                  <dt>Remaining Balance</dt>
                  <dd className="tabular-nums">{currentMember.balance} cr</dd>
                </div>
              </dl>
            </div>
          </div>
        ) : (
          <div className="modal-body">
            <div className="booking-offer-meta">
              <span className="meta-chip">
                <User size={13} aria-hidden="true" />
                <strong>{mentor?.name}</strong>
              </span>
              <StatusBadge label={liveOffer.level} />
              <span className="meta-chip">
                <Clock size={13} aria-hidden="true" />
                {liveOffer.duration} min
              </span>
              <span className="meta-chip">
                <Coins size={13} aria-hidden="true" />
                {liveOffer.creditCost} cr
              </span>
              <span className="meta-chip">
                ★ {ratingStats.ratingCount > 0 ? `${ratingStats.averageRating.toFixed(1)} (${ratingStats.ratingCount})` : '0.0 (0)'}
              </span>
            </div>

            <div className="booking-section">
              <h3 className="booking-section-title">1. Choose date &amp; time</h3>
              {openSlots.length === 0 ? (
                <div className="inline-alert is-error" role="alert">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>This offer is Fully Booked.</span>
                </div>
              ) : (
                <div className="slot-picker-list" role="radiogroup" aria-label="Available time slots">
                  {openSlots.map((slot) => {
                    const isSelected = slot.id === selectedSlotId;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        className={`slot-option ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => {
                          setSelectedSlotId(slot.id);
                          setErrorMsg('');
                        }}
                      >
                        <span className="slot-option-main">
                          <Calendar size={14} aria-hidden="true" />
                          <span>{formatDateTimeLocal(slot.startTime)}</span>
                        </span>
                        <span className="slot-option-rel">
                          {formatRelativeTime(slot.startTime, nowMs)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="booking-section">
              <h3 className="booking-section-title">2. Review credits</h3>
              <div className="credit-summary-card">
                <div className="credit-summary-row">
                  <span>Current balance</span>
                  <strong className="tabular-nums">{currentMember.balance} cr</strong>
                </div>
                <div className="credit-summary-row">
                  <span>Session cost</span>
                  <strong className="tabular-nums text-rose">-{liveOffer.creditCost} cr</strong>
                </div>
                <div className="credit-summary-row is-total">
                  <span>Remaining balance</span>
                  <strong className="tabular-nums">
                    {currentMember.balance - liveOffer.creditCost} cr
                  </strong>
                </div>
              </div>
            </div>

            {(errorMsg || (preCheck && !preCheck.ok)) && (
              <div className="inline-alert is-error" role="alert">
                <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
                <span>{errorMsg || preCheck.message}</span>
              </div>
            )}
          </div>
        )}

        <div className="modal-footer">
          {confirmedBooking ? (
            <>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Back to Marketplace
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onClose();
                  onGoToSessions();
                }}
              >
                Go to My Sessions
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={openSlots.length === 0}
                onClick={handleConfirm}
              >
                Confirm Booking ({liveOffer.creditCost} cr)
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
