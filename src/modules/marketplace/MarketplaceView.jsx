import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Award,
  CalendarClock,
  Clock,
  Coins,
  FilterX,
  Mail,
  Search,
  Sparkles,
  Star,
  User,
} from 'lucide-react';
import { EmptyState } from '../../components/EmptyState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { SUBMISSION_INFO } from '../../config/submission.js';
import { useSkillSwap } from '../../state/SkillSwapContext.jsx';
import { CATEGORIES, LEVELS } from '../../utils/constants.js';
import { getRecommendedOffers } from '../../utils/insights.js';
import { filterAndSortOffers } from '../../utils/skillSwapEngine.js';

export function MarketplaceView({ onOpenBooking, onOpenLeaderboard }) {
  const { state, nowMs, currentMember, membersById, showNotification } = useSkillSwap();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [level, setLevel] = useState('All');
  const [sortBy, setSortBy] = useState('recommended');

  const filteredOffers = useMemo(
    () =>
      filterAndSortOffers(
        state.offers,
        membersById,
        state.ratings,
        { search, category, level, sortBy },
        nowMs
      ),
    [state.offers, membersById, state.ratings, search, category, level, sortBy, nowMs]
  );

  const recommended = useMemo(
    () => getRecommendedOffers(state, currentMember.id, nowMs, 3),
    [state, currentMember.id, nowMs]
  );

  const hasActiveFilters =
    search.trim() !== '' ||
    category !== 'All' ||
    level !== 'All' ||
    sortBy !== 'recommended';

  const handleResetFilters = () => {
    setSearch('');
    setCategory('All');
    setLevel('All');
    setSortBy('recommended');
  };

  const handleCardBookClick = (item) => {
    if (item.isFullyBooked) {
      showNotification(
        'error',
        `"${item.offer.title}" is Fully Booked and has no open time slots.`
      );
      return;
    }
    if (item.offer.mentorId === currentMember.id) {
      showNotification('error', 'You cannot book your own skill offer.');
      return;
    }
    onOpenBooking(item.offer);
  };

  return (
    <section className="page-section" aria-labelledby="marketplace-heading">
      <div className="marketplace-intro">
        <div className="marketplace-intro-copy">
          <h1 id="marketplace-heading" className="hero-title">
            {SUBMISSION_INFO.tagline}
          </h1>
          <div className="student-badge-card" aria-label="Student submission details">
            <span className="student-badge-name">{SUBMISSION_INFO.studentName}</span>
            <span className="student-badge-sep" aria-hidden="true">·</span>
            <span className="student-badge-roll tabular-nums">
              Roll No: <strong>{SUBMISSION_INFO.studentRollNumber}</strong>
            </span>
            <span className="student-badge-sep" aria-hidden="true">·</span>
            <a href={`mailto:${SUBMISSION_INFO.studentEmail}`} className="student-badge-email">
              <Mail size={15} aria-hidden="true" />
              <span>{SUBMISSION_INFO.studentEmail}</span>
            </a>
          </div>
        </div>

        <div className="intro-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenLeaderboard}
          >
            <Award size={14} aria-hidden="true" />
            <span>Top Mentors</span>
          </button>
        </div>
      </div>

      <div className="filter-bar" role="region" aria-label="Search and filter skill offers">
        <div className="filter-field filter-search">
          <label htmlFor="marketplace-search" className="filter-label">
            Search
          </label>
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" aria-hidden="true" />
            <input
              id="marketplace-search"
              type="search"
              className="form-input search-input"
              placeholder="Skill or mentor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-category" className="filter-label">
            Category
          </label>
          <select
            id="filter-category"
            className="form-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="filter-level" className="filter-label">
            Level
          </label>
          <select
            id="filter-level"
            className="form-select"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          >
            <option value="All">All Levels</option>
            {LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="sort-offers" className="filter-label">
            <ArrowUpDown size={12} aria-hidden="true" /> Sort
          </label>
          <select
            id="sort-offers"
            className="form-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="recommended">Recommended</option>
            <option value="cost-asc">Cost: Low to High</option>
            <option value="cost-desc">Cost: High to Low</option>
            <option value="rating-desc">Rating: High to Low</option>
            <option value="rating-asc">Rating: Low to High</option>
          </select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-ghost btn-clear-filters"
            onClick={handleResetFilters}
          >
            <FilterX size={15} aria-hidden="true" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {recommended.length > 0 && !hasActiveFilters && (
        <div className="recommended-strip" aria-label="Recommended based on your booked categories">
          <span className="recommended-label">
            <Sparkles size={13} aria-hidden="true" />
            For you:
          </span>
          <div className="recommended-pills">
            {recommended.map((rec) => (
              <button
                key={rec.offer.id}
                type="button"
                className="recommended-chip"
                onClick={() => onOpenBooking(rec.offer)}
              >
                <span>{rec.offer.title}</span>
                <span className="tabular-nums text-muted">· {rec.offer.creditCost} cr</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {filteredOffers.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching skill offers"
          description="Try clearing filters or searching another keyword."
          action={
            <button type="button" className="btn btn-primary" onClick={handleResetFilters}>
              Clear Filters
            </button>
          }
        />
      ) : (
        <div className="offers-grid">
          {filteredOffers.map((item) => {
            const {
              offer,
              mentorName,
              averageRating,
              ratingCount,
              openSlotsCount,
              isFullyBooked,
            } = item;
            const isOwnOffer = offer.mentorId === currentMember.id;

            return (
              <article
                key={offer.id}
                className={`offer-card ${isFullyBooked ? 'is-fully-booked' : ''}`}
              >
                <div className="offer-card-top">
                  <div className="offer-badges-row">
                    <span className="category-text">{offer.category}</span>
                    <StatusBadge label={offer.level} />
                  </div>
                  <div className="offer-status-flags">
                    {isFullyBooked && <StatusBadge label="Fully Booked" />}
                    {isOwnOffer && <StatusBadge label="Your Offer" />}
                  </div>
                </div>

                <h2 className="offer-title">{offer.title}</h2>

                <div className="offer-mentor-row">
                  <span className="offer-mentor-name">
                    <User size={14} aria-hidden="true" />
                    <span>{mentorName}</span>
                  </span>
                  <span
                    className="offer-rating"
                    title={
                      ratingCount > 0
                        ? `${averageRating.toFixed(1)} out of 5 (${ratingCount})`
                        : 'No ratings yet'
                    }
                  >
                    <Star
                      size={14}
                      className={ratingCount > 0 ? 'star-filled' : 'star-empty'}
                      fill={ratingCount > 0 ? 'currentColor' : 'none'}
                      aria-hidden="true"
                    />
                    {ratingCount > 0 ? (
                      <span className="tabular-nums">
                        <strong>{averageRating.toFixed(1)}</strong>{' '}
                        <span className="text-muted">({ratingCount})</span>
                      </span>
                    ) : (
                      <span className="text-muted tabular-nums">0.0 (0)</span>
                    )}
                  </span>
                </div>

                <div className="offer-specs-row">
                  <span className="spec-item">
                    <Clock size={14} aria-hidden="true" />
                    <span>{offer.duration} min</span>
                  </span>
                  <span className="spec-item">
                    <CalendarClock size={14} aria-hidden="true" />
                    <span className="tabular-nums">
                      {openSlotsCount} slot{openSlotsCount === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className="spec-item spec-cost">
                    <Coins size={14} aria-hidden="true" />
                    <strong className="tabular-nums">
                      {offer.creditCost} cr
                    </strong>
                  </span>
                </div>

                <div className="offer-card-footer">
                  <button
                    type="button"
                    className={`btn btn-block ${
                      isFullyBooked
                        ? 'btn-disabled'
                        : isOwnOffer
                        ? 'btn-secondary'
                        : 'btn-primary'
                    }`}
                    disabled={isFullyBooked}
                    onClick={() => handleCardBookClick(item)}
                  >
                    {isFullyBooked
                      ? 'Fully Booked'
                      : isOwnOffer
                      ? 'Your Offer'
                      : 'Book Session'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
