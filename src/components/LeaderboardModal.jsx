import React, { useEffect } from 'react';
import { Award, Star, X } from 'lucide-react';
import { useSkillSwap } from '../state/SkillSwapContext.jsx';
import { getMentorLeaderboard } from '../utils/insights.js';

export function LeaderboardModal({ isOpen, onClose }) {
  const { state } = useSkillSwap();

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const rows = getMentorLeaderboard(state);

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal-card modal-card-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="leaderboard-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <h2 id="leaderboard-title" className="modal-title">
              Mentor Leaderboard
            </h2>
            <p className="panel-subtitle">Ranked by completed teaching sessions and learner ratings.</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close leaderboard"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="modal-body">
          <div className="leaderboard-list">
            {rows.map((entry, idx) => (
              <div key={entry.memberId} className="leaderboard-row">
                <div className="leaderboard-rank tabular-nums">
                  {idx === 0 ? <Award size={16} className="text-amber" aria-hidden="true" /> : `#${idx + 1}`}
                </div>
                <div className="leaderboard-info">
                  <strong>{entry.name}</strong>
                  <span>{entry.major}</span>
                </div>
                <div className="leaderboard-stats">
                  <span className="tabular-nums">
                    <strong>{entry.completedSessions}</strong> completed
                  </span>
                  <span className="leaderboard-rating tabular-nums">
                    <Star size={13} className="star-filled" fill="currentColor" aria-hidden="true" />
                    {entry.ratingCount > 0
                      ? `${entry.averageRating.toFixed(1)} (${entry.ratingCount})`
                      : '0.0 (0)'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
