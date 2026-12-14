import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Plus,
  Star,
  Trash2,
  User,
} from 'lucide-react';
import { EmptyState } from '../../components/EmptyState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useSkillSwap } from '../../state/SkillSwapContext.jsx';
import {
  BOOKING_STATUSES,
  CATEGORIES,
  DURATIONS,
  LEVELS,
} from '../../utils/constants.js';
import {
  formatDateTimeLocal,
  getLocalDateTimeInputDefault,
  getLocalDateTimeInputMin,
  toMs,
} from '../../utils/dateTime.js';
import { getOfferRatingStats, validateCreateOffer } from '../../utils/skillSwapEngine.js';

export function MentorDeskView() {
  const {
    state,
    nowMs,
    currentMember,
    membersById,
    performCreateOffer,
    performCompleteSession,
    performAddSlot,
    performRemoveSlot,
  } = useSkillSwap();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [level, setLevel] = useState(LEVELS[0]);
  const [duration, setDuration] = useState(60);
  const [creditCost, setCreditCost] = useState('3');
  const [description, setDescription] = useState('');
  const [slotInput, setSlotInput] = useState(() => getLocalDateTimeInputDefault(24));
  const [pendingSlots, setPendingSlots] = useState([]);
  const [formError, setFormError] = useState('');
  const [slotError, setSlotError] = useState('');
  const [extraSlotValues, setExtraSlotValues] = useState({});

  const myOffers = useMemo(
    () => state.offers.filter((o) => o.mentorId === currentMember.id),
    [state.offers, currentMember.id]
  );

  const mentorBookings = useMemo(
    () =>
      state.bookings
        .filter((b) => b.mentorId === currentMember.id)
        .sort((a, b) => toMs(a.startTime) - toMs(b.startTime)),
    [state.bookings, currentMember.id]
  );

  const handleAddPendingSlot = () => {
    setSlotError('');
    setFormError('');
    const currentTime = Date.now();
    const ms = toMs(slotInput);
    if (!slotInput || !Number.isFinite(ms)) {
      setSlotError('Choose a valid date and time.');
      return;
    }
    if (ms <= currentTime) {
      setSlotError('Past time slots are not allowed.');
      return;
    }
    const iso = new Date(ms).toISOString();
    if (pendingSlots.some((s) => toMs(s) === ms)) {
      setSlotError('Slot already added.');
      return;
    }
    setPendingSlots((prev) => [...prev, iso].sort((a, b) => toMs(a) - toMs(b)));
  };

  const handleRemovePendingSlot = (isoToRemove) => {
    setPendingSlots((prev) => prev.filter((iso) => iso !== isoToRemove));
  };

  const handleCreateOfferSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    setSlotError('');
    const currentTime = Date.now();

    const parsedCost = creditCost === '' ? NaN : Number(creditCost);
    const validation = validateCreateOffer(
      {
        title,
        category,
        level,
        duration: Number(duration),
        creditCost: parsedCost,
        slotTimes: pendingSlots,
      },
      currentTime
    );

    if (!validation.ok) {
      setFormError(validation.message);
      return;
    }

    const result = performCreateOffer({
      title,
      category,
      level,
      duration: Number(duration),
      creditCost: parsedCost,
      description,
      slotTimes: pendingSlots,
    });

    if (!result.ok) {
      setFormError(result.message);
      return;
    }

    setTitle('');
    setDescription('');
    setPendingSlots([]);
    setCreditCost('3');
    setSlotInput(getLocalDateTimeInputDefault(24, currentTime));
  };

  return (
    <section className="page-section" aria-labelledby="mentor-desk-heading">
      <div className="section-header-row">
        <h1 id="mentor-desk-heading" className="page-title">
          Mentor Desk · {currentMember.name}
        </h1>
      </div>

      <div className="mentor-layout-grid">
        <div className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">Create New Offer</h2>
          </div>

          <form className="offer-form" onSubmit={handleCreateOfferSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="offer-title" className="form-label">
                Skill Title <span className="required-mark">*</span>
              </label>
              <input
                id="offer-title"
                type="text"
                className="form-input"
                placeholder="e.g. TypeScript Generics"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFormError('');
                }}
              />
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label htmlFor="offer-category" className="form-label">
                  Category <span className="required-mark">*</span>
                </label>
                <select
                  id="offer-category"
                  className="form-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="offer-level" className="form-label">
                  Level <span className="required-mark">*</span>
                </label>
                <select
                  id="offer-level"
                  className="form-select"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                >
                  {LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label htmlFor="offer-duration" className="form-label">
                  Duration <span className="required-mark">*</span>
                </label>
                <select
                  id="offer-duration"
                  className="form-select"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                >
                  {DURATIONS.map((dur) => (
                    <option key={dur} value={dur}>
                      {dur} minutes
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="offer-cost" className="form-label">
                  Credit Cost (1–5) <span className="required-mark">*</span>
                </label>
                <input
                  id="offer-cost"
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  className="form-input"
                  value={creditCost}
                  onChange={(e) => {
                    setCreditCost(e.target.value);
                    setFormError('');
                  }}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="offer-description" className="form-label">
                Description
              </label>
              <textarea
                id="offer-description"
                rows={2}
                className="form-input"
                placeholder="Optional summary..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="offer-slot-input" className="form-label">
                Future Time Slots <span className="required-mark">*</span>
              </label>
              <div className="slot-adder-row">
                <input
                  id="offer-slot-input"
                  type="datetime-local"
                  className="form-input"
                  min={getLocalDateTimeInputMin(nowMs)}
                  value={slotInput}
                  onChange={(e) => {
                    setSlotInput(e.target.value);
                    setSlotError('');
                  }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleAddPendingSlot}
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>Add Slot</span>
                </button>
              </div>

              {slotError && (
                <p className="field-error" role="alert">
                  {slotError}
                </p>
              )}

              {pendingSlots.length > 0 && (
                <ul className="pending-slots-list" aria-label="Added time slots">
                  {pendingSlots.map((iso) => (
                    <li key={iso} className="pending-slot-chip">
                      <span>{formatDateTimeLocal(iso)}</span>
                      <button
                        type="button"
                        className="chip-remove-btn"
                        onClick={() => handleRemovePendingSlot(iso)}
                        aria-label={`Remove slot ${formatDateTimeLocal(iso)}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {formError && (
              <div className="inline-alert is-error" role="alert">
                <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block">
              Publish Offer
            </button>
          </form>
        </div>

        <div className="panel-card">
          <div className="panel-header">
            <h2 className="panel-title">Incoming Bookings</h2>
          </div>

          {mentorBookings.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No bookings yet"
              description="Bookings on your offers appear here sorted by start time."
            />
          ) : (
            <div className="mentor-bookings-list">
              {mentorBookings.map((booking) => {
                const learner = membersById[booking.learnerId];
                const hasStarted = nowMs >= toMs(booking.startTime);
                const canComplete =
                  booking.status === BOOKING_STATUSES.BOOKED && hasStarted;

                return (
                  <div key={booking.id} className="mentor-booking-item">
                    <div className="mentor-booking-top">
                      <div className="session-id-group">
                        <span className="mono-id">{booking.id}</span>
                        <StatusBadge label={booking.status} />
                      </div>
                      <span className="spec-cost tabular-nums">
                        <Coins size={14} aria-hidden="true" />
                        {booking.creditCost} cr
                      </span>
                    </div>

                    <h3 className="mentor-booking-title">{booking.skillTitle}</h3>

                    <div className="mentor-booking-meta">
                      <span>
                        <User size={13} aria-hidden="true" />
                        <strong>{learner?.name || 'Unknown'}</strong>
                      </span>
                      <span>
                        <Calendar size={13} aria-hidden="true" />
                        {formatDateTimeLocal(booking.startTime)}
                      </span>
                      <span>
                        <Clock size={13} aria-hidden="true" />
                        {booking.duration} min
                      </span>
                    </div>

                    <div className="mentor-booking-footer">
                      {booking.status === BOOKING_STATUSES.BOOKED && (
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            canComplete ? 'btn-success' : 'btn-secondary'
                          }`}
                          onClick={() => performCompleteSession(booking.id)}
                        >
                          <CheckCircle2 size={15} aria-hidden="true" />
                          <span>
                            {canComplete
                              ? `Complete (+${booking.creditCost} cr)`
                              : 'Complete Session'}
                          </span>
                        </button>
                      )}

                      {booking.status === BOOKING_STATUSES.COMPLETED && (
                        <span className="earned-confirmation">
                          <CheckCircle2 size={15} aria-hidden="true" />
                          +{booking.creditCost} cr earned
                        </span>
                      )}

                      {booking.status === BOOKING_STATUSES.CANCELLED && (
                        <span className="text-muted">Cancelled</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">My Skill Offers ({myOffers.length})</h2>
        </div>

        {myOffers.length === 0 ? (
          <EmptyState
            icon={Star}
            title="No published offers yet"
            description="Create an offer above to start teaching."
          />
        ) : (
          <div className="my-offers-grid">
            {myOffers.map((offer) => {
              const stats = getOfferRatingStats(offer.id, state.ratings);
              const extraSlotVal =
                extraSlotValues[offer.id] ?? getLocalDateTimeInputDefault(36, nowMs);

              return (
                <div key={offer.id} className="my-offer-card">
                  <div className="offer-card-top">
                    <span className="category-text">{offer.category}</span>
                    <StatusBadge label={offer.level} />
                  </div>
                  <h3 className="my-offer-title">{offer.title}</h3>
                  <div className="offer-specs-row">
                    <span className="spec-item">
                      <Clock size={14} aria-hidden="true" />
                      {offer.duration} min
                    </span>
                    <span className="spec-item spec-cost tabular-nums">
                      <Coins size={14} aria-hidden="true" />
                      {offer.creditCost} cr
                    </span>
                    <span className="spec-item tabular-nums">
                      <Star size={14} className="star-filled" aria-hidden="true" />
                      {stats.ratingCount > 0
                        ? `${stats.averageRating.toFixed(1)} (${stats.ratingCount})`
                        : '0.0 (0)'}
                    </span>
                  </div>

                  <div className="my-offer-slots-section">
                    <span className="filter-label">Slots ({offer.slots.length})</span>
                    <ul className="manage-slots-list">
                      {offer.slots.map((slot) => {
                        const isBooked = Boolean(slot.bookedByBookingId);
                        const isPast = toMs(slot.startTime) <= nowMs;
                        return (
                          <li key={slot.id} className="manage-slot-row">
                            <span className="manage-slot-time">
                              {formatDateTimeLocal(slot.startTime)}
                            </span>
                            <span className="manage-slot-right">
                              {isBooked ? (
                                <span className="slot-tag is-booked">
                                  Booked ({slot.bookedByBookingId})
                                </span>
                              ) : isPast ? (
                                <span className="slot-tag is-past">Past</span>
                              ) : (
                                <span className="slot-tag is-open">Open</span>
                              )}
                              {!isBooked && offer.slots.length > 1 && (
                                <button
                                  type="button"
                                  className="icon-btn-xs"
                                  title="Remove unbooked slot"
                                  aria-label={`Remove slot ${formatDateTimeLocal(slot.startTime)}`}
                                  onClick={() => performRemoveSlot(offer.id, slot.id)}
                                >
                                  <Trash2 size={13} aria-hidden="true" />
                                </button>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="extra-slot-field">
                      <label htmlFor={`extra-slot-${offer.id}`} className="filter-label">
                        Add future slot
                      </label>
                      <div className="add-extra-slot-row">
                        <input
                          id={`extra-slot-${offer.id}`}
                          type="datetime-local"
                          className="form-input form-input-sm"
                          min={getLocalDateTimeInputMin(nowMs)}
                          value={extraSlotVal}
                          onChange={(e) =>
                            setExtraSlotValues((prev) => ({
                              ...prev,
                              [offer.id]: e.target.value,
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => performAddSlot(offer.id, extraSlotVal)}
                        >
                          <Plus size={14} aria-hidden="true" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
