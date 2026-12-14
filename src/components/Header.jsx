import React, { useEffect, useRef } from 'react';
import {
  CalendarCheck,
  Coins,
  GraduationCap,
  Moon,
  RotateCcw,
  Store,
  Sun,
  Users,
  Wallet,
} from 'lucide-react';
import { BOOKING_STATUSES } from '../utils/constants.js';
import { useSkillSwap } from '../state/SkillSwapContext.jsx';

function SkillSwapLogo() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#0F172A" />
      <path
        d="M9.5 13H21.5L18 9.5"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22.5 19H10.5L14 22.5"
        stroke="#38BDF8"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Header({ activeTab, onSelectTab, onRequestReset, theme, onToggleTheme }) {
  const { state, currentMember, switchMember } = useSkillSwap();
  const headerRef = useRef(null);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return undefined;
    const syncHeight = () => {
      document.documentElement.style.setProperty('--header-height', `${el.offsetHeight}px`);
    };
    syncHeight();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncHeight);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncHeight);
    return () => window.removeEventListener('resize', syncHeight);
  }, []);

  const activeLearnerCount = state.bookings.filter(
    (b) => b.learnerId === currentMember.id && b.status === BOOKING_STATUSES.BOOKED
  ).length;

  const activeMentorCount = state.bookings.filter(
    (b) => b.mentorId === currentMember.id && b.status === BOOKING_STATUSES.BOOKED
  ).length;

  const navItems = [
    { id: 'marketplace', label: 'Marketplace', icon: Store },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    {
      id: 'sessions',
      label: 'My Sessions',
      icon: CalendarCheck,
      badge: activeLearnerCount > 0 ? activeLearnerCount : null,
    },
    {
      id: 'mentor',
      label: 'Mentor Desk',
      icon: GraduationCap,
      badge: activeMentorCount > 0 ? activeMentorCount : null,
    },
  ];

  return (
    <header ref={headerRef} className="site-header">
      <div className="container header-inner">
        <div className="header-brand-row">
          <button
            type="button"
            className="brand-button"
            onClick={() => onSelectTab('marketplace')}
            aria-label="SkillSwap Marketplace"
          >
            <SkillSwapLogo />
            <span className="brand-name">SkillSwap</span>
          </button>

          <div className="header-utilities-mobile">
            <button
              type="button"
              className="credit-pill"
              onClick={() => onSelectTab('wallet')}
              aria-label={`Credit balance: ${currentMember.balance} credits. Open Wallet`}
            >
              <Coins size={14} aria-hidden="true" />
              <span className="tabular-nums">{currentMember.balance}</span>
              <span className="credit-pill-unit">cr</span>
            </button>
          </div>
        </div>

        <nav className="main-nav" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-tab ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge !== null && item.badge !== undefined && (
                  <span className="nav-badge tabular-nums">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="header-controls">
          <div className="member-switcher-wrap">
            <label htmlFor="member-switcher" className="sr-only">
              Active member
            </label>
            <Users size={14} className="member-switcher-icon" aria-hidden="true" />
            <select
              id="member-switcher"
              className="member-switcher"
              value={currentMember.id}
              onChange={(e) => switchMember(e.target.value)}
              aria-label="Switch active demo member"
            >
              {state.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name} ({member.balance} cr)
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="credit-pill desktop-only-pill"
            onClick={() => onSelectTab('wallet')}
            aria-label={`Credit balance: ${currentMember.balance} credits. Open Wallet`}
          >
            <Coins size={14} aria-hidden="true" />
            <span className="tabular-nums">{currentMember.balance}</span>
            <span className="credit-pill-unit">
              cr
            </span>
          </button>

          <button
            type="button"
            className="icon-btn-outlined"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {theme === 'dark' ? (
              <Sun size={15} aria-hidden="true" />
            ) : (
              <Moon size={15} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="btn-reset-demo"
            onClick={onRequestReset}
            title="Restore demo data"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </header>
  );
}
