import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarCheck,
  Clock,
  Coins,
  List,
  Star,
  User,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useSkillSwap } from '../../state/SkillSwapContext.jsx';
import { BOOKING_STATUSES, MAX_ACTIVE_BOOKINGS } from '../../utils/constants.js';
import {
  formatDateLocal,
  formatDateTimeLocal,
  formatTimeLocal,
  toMs,
} from '../../utils/dateTime.js';
import { groupUpcomingBookingsByDate } from '../../utils/insights.js';
import { calculateCancellationRefund } from '../../utils/skillSwapEngine.js';

function SessionRatingControl({ booking, existingRating, onSubmitRating }) {
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState('');

  if (existingRating) {
    return (
      <div className="rating-submitted-box">
        <div className="rating-stars-display" aria-label={`Rated ${existingRating.score} out of 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              size={14}
              className={n <= existingRating.score ? 'star-filled' : 'star-empty'}
              fill={n <= existingRating.score ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          ))}
          <span className="rating-score-text tabular-nums">
            Rated {existingRating.score}/5
          </span>
        </div>
        {existingRating.comment && (
          <p className="rating-comment-text">&ldquo;{existingRating.comment}&rdquo;</p>
        )}
      </div>
    );
  }

  return (
    <form
      className="rating-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitRating(booking.id, score, comment);
      }}
    >
      <div className="rating-form-header">
        <span className="rating-prompt">Rate mentor</span>
        <div className="star-selector" role="radiogroup" aria-label={`Rate ${booking.skillTitle}`}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={score === value}
              aria-label={`${value} star${value === 1 ? '' : 's'}`}
              className={`star-btn ${value <= score ? 'is-active' : ''}`}
              onClick={() => setScore(value)}
            >
              <Star
                size={17}
                fill={value <= score ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      </div>
      <div className="rating-comment-field">
        <label htmlFor={`comment-${booking.id}`} className="filter-label">
          Feedback
        </label>
        <div className="rating-form-row">
          <input
            id={`comment-${booking.id}`}
            type="text"
            className="form-input form-input-sm"
            placeholder="Optional note..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={180}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            Submit
          </button>
        </div>
      </div>
    </form>
  );
}

export function MySessionsView({ onGoToMarketplace }) {
  const {
    state,
    nowMs,
    currentMember,
    membersById,
    performCancelSession,
    performRateSession,
  } = useSkillSwap();

  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('list');
  const [cancelTarget, setCancelTarget] = useState(null);

  const myBookings = useMemo(() => {
    const list = state.bookings.filter((b) => b.learnerId === currentMember.id);
    const statusWeight = {
      [BOOKING_STATUSES.BOOKED]: 0,
      [BOOKING_STATUSES.COMPLETED]: 1,
      [BOOKING_STATUSES.CANCELLED]: 2,
    };
    return list.sort((a, b) => {
      if (statusWeight[a.status] !== statusWeight[b.status]) {
        return statusWeight[a.status] - statusWeight[b.status];
      }
      return toMs(a.startTime) - toMs(b.startTime);
    });
  }, [state.bookings, currentMember.id]);

  const activeCount = myBookings.filter((b) => b.status === BOOKING_STATUSES.BOOKED).length;

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'All') return myBookings;
    return myBookings.filter((b) => b.status === statusFilter);
  }, [myBookings, statusFilter]);

  const scheduleGroups = useMemo(
    () => groupUpcomingBookingsByDate(myBookings, nowMs),
    [myBookings, nowMs]
  );

  const ratingsByBookingId = useMemo(() => {
    const map = {};
    for (const r of state.ratings) {
      map[r.bookingId] = r;
    }
    return map;
  }, [state.ratings]);

  const cancelPreview = cancelTarget
    ? calculateCancellationRefund(cancelTarget.creditCost, cancelTarget.startTime, nowMs)
    : null;

  return (
    <section className="page-section" aria-labelledby="sessions-heading">
      <div className="section-header-row">
        <div>
          <h1 id="sessions-heading" className="page-title">
            My Sessions
          </h1>
          <p className="page-subtitle">
            {currentMember.name} ·{' '}
            <strong className="tabular-nums">
              {activeCount}/{MAX_ACTIVE_BOOKINGS}
            </strong>{' '}
            active
          </p>
        </div>

        <div className="sessions-toolbar-controls">
          <div className="segmented-tabs" role="group" aria-label="View mode">
            <button
              type="button"
              className={`segmented-tab ${viewMode === 'list' ? 'is-active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <List size={13} aria-hidden="true" /> List
            </button>
            <button
              type="button"
              className={`segmented-tab ${viewMode === 'schedule' ? 'is-active' : ''}`}
              onClick={() => setViewMode('schedule')}
            >
              <Calendar size={13} aria-hidden="true" /> Schedule
            </button>
          </div>

          {viewMode === 'list' && (
            <div className="segmented-tabs" role="tablist" aria-label="Filter sessions by status">
              {['All', 'Booked', 'Completed', 'Cancelled'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === tab}
                  className={`segmented-tab ${statusFilter === tab ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {viewMode === 'schedule' ? (
        scheduleGroups.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No upcoming sessions scheduled"
            description="Book a slot in the Marketplace to populate your schedule."
            action={
              <button type="button" className="btn btn-primary" onClick={onGoToMarketplace}>
                Browse Marketplace
              </button>
            }
          />
        ) : (
          <div className="schedule-groups">
            {scheduleGroups.map((group) => (
              <div key={group.dateKey} className="panel-card">
                <h2 className="schedule-day-title">{formatDateLocal(group.sampleIso)}</h2>
                <div className="schedule-day-items">
                  {group.items.map((booking) => {
                    const mentor = membersById[booking.mentorId];
                    return (
                      <div key={booking.id} className="schedule-row">
                        <span className="schedule-time tabular-nums">
                          {formatTimeLocal(booking.startTime)}
                        </span>
                        <div className="schedule-info">
                          <strong>{booking.skillTitle}</strong>
                          <span>
                            {mentor?.name} · {booking.duration} min · {booking.id}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setCancelTarget(booking)}
                        >
                          Cancel
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title={
            statusFilter === 'All'
              ? 'No booked sessions yet'
              : `No ${statusFilter} sessions`
          }
          description="Book a peer session in the Marketplace to see it here."
          action={
            <button type="button" className="btn btn-primary" onClick={onGoToMarketplace}>
              Browse Marketplace
            </button>
          }
        />
      ) : (
        <div className="sessions-list">
          {filteredBookings.map((booking) => {
            const mentor = membersById[booking.mentorId];
            const existingRating = ratingsByBookingId[booking.id];

            return (
              <article key={booking.id} className="session-card">
                <div className="session-card-main">
                  <div className="session-card-top">
                    <div className="session-id-group">
                      <span className="mono-id">{booking.id}</span>
                      <StatusBadge label={booking.status} />
                      <span className="category-text">{booking.category}</span>
                    </div>
                    <span className="session-cost-tag tabular-nums">
                      <Coins size={14} aria-hidden="true" />
                      {booking.creditCost} cr
                    </span>
                  </div>

                  <h2 className="session-title">{booking.skillTitle}</h2>

                  <div className="session-meta-row">
                    <span className="meta-item">
                      <User size={14} aria-hidden="true" />
                      <strong>{mentor?.name || 'Unknown'}</strong>
                    </span>
                    <span className="meta-item">
                      <Calendar size={14} aria-hidden="true" />
                      <span>{formatDateTimeLocal(booking.startTime)}</span>
                    </span>
                    <span className="meta-item">
                      <Clock size={14} aria-hidden="true" />
                      <span>{booking.duration} min</span>
                    </span>
                    {booking.status === BOOKING_STATUSES.CANCELLED && (
                      <span className="meta-item text-amber tabular-nums">
                        Refunded: +{booking.refundAmount ?? 0} cr
                      </span>
                    )}
                  </div>
                </div>

                <div className="session-card-actions">
                  {booking.status === BOOKING_STATUSES.BOOKED && (
                    <button
                      type="button"
                      className="btn btn-outline-danger"
                      onClick={() => setCancelTarget(booking)}
                    >
                      <XCircle size={15} aria-hidden="true" />
                      <span>Cancel Session</span>
                    </button>
                  )}

                  {booking.status === BOOKING_STATUSES.COMPLETED && (
                    <SessionRatingControl
                      booking={booking}
                      existingRating={existingRating}
                      onSubmitRating={performRateSession}
                    />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        title={`Cancel ${cancelTarget?.id || ''}?`}
        description={`Cancelling "${cancelTarget?.skillTitle || ''}" frees this slot immediately.`}
        variant="danger"
        confirmLabel={
          cancelPreview
            ? `Cancel & Refund ${cancelPreview.refundAmount} cr`
            : 'Confirm Cancel'
        }
        onClose={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) {
            performCancelSession(cancelTarget.id);
            setCancelTarget(null);
          }
        }}
        details={
          cancelTarget &&
          cancelPreview && (
            <div className="refund-preview-details">
              <div className="credit-summary-row">
                <span>Session cost</span>
                <strong className="tabular-nums">{cancelTarget.creditCost} cr</strong>
              </div>
              <div className="credit-summary-row">
                <span>Policy</span>
                <strong>
                  {cancelPreview.isFullRefund
                    ? '2+ hours notice (100%)'
                    : 'Under 2 hours (50% floored)'}
                </strong>
              </div>
              <div className="credit-summary-row is-total">
                <span>Refund</span>
                <strong className="tabular-nums text-emerald">
                  +{cancelPreview.refundAmount} cr
                </strong>
              </div>
            </div>
          )
        }
      />
    </section>
  );
}
