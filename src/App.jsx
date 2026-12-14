import React, { useEffect, useState } from 'react';
import { ConfirmDialog } from './components/ConfirmDialog.jsx';
import { Header } from './components/Header.jsx';
import { LeaderboardModal } from './components/LeaderboardModal.jsx';
import { NotificationBanner } from './components/NotificationBanner.jsx';
import { SUBMISSION_INFO } from './config/submission.js';
import { BookingModal } from './modules/booking/BookingModal.jsx';
import { MarketplaceView } from './modules/marketplace/MarketplaceView.jsx';
import { MentorDeskView } from './modules/mentor/MentorDeskView.jsx';
import { MySessionsView } from './modules/sessions/MySessionsView.jsx';
import { WalletView } from './modules/wallet/WalletView.jsx';
import { SkillSwapProvider, useSkillSwap } from './state/SkillSwapContext.jsx';

const THEME_STORAGE_KEY = 'skillswap_theme_v2';

function SkillSwapShell() {
  const { notification, dismissNotification, performResetDemo } = useSkillSwap();
  const [activeTab, setActiveTab] = useState('marketplace');
  const [bookingOffer, setBookingOffer] = useState(null);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return globalThis.localStorage?.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onRequestReset={() => setShowResetDialog(true)}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      <NotificationBanner
        notification={notification}
        onDismiss={dismissNotification}
      />

      <main className="main-content container">
        {activeTab === 'marketplace' && (
          <MarketplaceView
            onOpenBooking={(offer) => setBookingOffer(offer)}
            onOpenLeaderboard={() => setShowLeaderboard(true)}
          />
        )}
        {activeTab === 'wallet' && (
          <WalletView onGoToMarketplace={() => setActiveTab('marketplace')} />
        )}
        {activeTab === 'sessions' && (
          <MySessionsView onGoToMarketplace={() => setActiveTab('marketplace')} />
        )}
        {activeTab === 'mentor' && <MentorDeskView />}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <p>
            <strong>SkillSwap</strong> · {SUBMISSION_INFO.tagline}
          </p>
          <p className="footer-meta">
            <strong>{SUBMISSION_INFO.studentName}</strong> · Roll No:{' '}
            <strong>{SUBMISSION_INFO.studentRollNumber}</strong> ·{' '}
            <a href={`mailto:${SUBMISSION_INFO.studentEmail}`} className="footer-link">
              {SUBMISSION_INFO.studentEmail}
            </a>
          </p>
        </div>
      </footer>

      {bookingOffer && (
        <BookingModal
          offer={bookingOffer}
          onClose={() => setBookingOffer(null)}
          onGoToSessions={() => setActiveTab('sessions')}
        />
      )}

      <LeaderboardModal
        isOpen={showLeaderboard}
        onClose={() => setShowLeaderboard(false)}
      />

      <ConfirmDialog
        isOpen={showResetDialog}
        title="Reset Demo Data?"
        description="Restores all demo members, 10-credit balances, offers, slots, bookings, ratings, and ledger history to the original starting state."
        confirmLabel="Restore Demo Dataset"
        variant="danger"
        onClose={() => setShowResetDialog(false)}
        onConfirm={() => {
          performResetDemo();
          setBookingOffer(null);
          setShowResetDialog(false);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <SkillSwapProvider>
      <SkillSwapShell />
    </SkillSwapProvider>
  );
}
