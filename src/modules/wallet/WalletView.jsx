import React, { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Download,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { EmptyState } from '../../components/EmptyState.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { useSkillSwap } from '../../state/SkillSwapContext.jsx';
import { TRANSACTION_TYPES } from '../../utils/constants.js';
import { formatDateTimeLocal } from '../../utils/dateTime.js';
import { generateWalletCsv } from '../../utils/insights.js';

export function WalletView({ onGoToMarketplace }) {
  const { state, currentMember, ledgerIntegrity, showNotification } = useSkillSwap();

  const memberTransactions = useMemo(
    () =>
      state.transactions
        .filter((tx) => tx.memberId === currentMember.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [state.transactions, currentMember.id]
  );

  const summary = useMemo(() => {
    let earned = 0;
    let spent = 0;
    let refunded = 0;
    for (const tx of memberTransactions) {
      if (tx.type === TRANSACTION_TYPES.EARNING) earned += tx.amount;
      if (tx.type === TRANSACTION_TYPES.BOOKING) spent += Math.abs(tx.amount);
      if (tx.type === TRANSACTION_TYPES.REFUND) refunded += tx.amount;
    }
    const ledgerNet = memberTransactions.reduce((acc, tx) => acc + tx.amount, 0);
    return { earned, spent, refunded, ledgerNet };
  }, [memberTransactions]);

  const handleExportCsv = () => {
    const csv = generateWalletCsv(currentMember, memberTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `skillswap-ledger-${currentMember.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotification('success', `Exported ledger CSV for ${currentMember.name}.`);
  };

  return (
    <section className="page-section" aria-labelledby="wallet-heading">
      <div className="section-header-row">
        <h1 id="wallet-heading" className="page-title">
          Credit Wallet · {currentMember.name}
        </h1>
        <div className="integrity-pill" title="Balance equals starting credits plus all ledger entries">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>{ledgerIntegrity.ok ? 'Ledger Reconciled' : 'Integrity Warning'}</span>
        </div>
      </div>

      <div className="wallet-overview-card">
        <div className="wallet-primary-metric">
          <span className="wallet-metric-label">
            <Coins size={15} aria-hidden="true" /> Current Balance
          </span>
          <div className="wallet-balance-number tabular-nums">
            {currentMember.balance}{' '}
            <span className="wallet-balance-unit">
              credit{currentMember.balance === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="wallet-sub-metrics">
          <div className="wallet-sub-stat">
            <span className="wallet-sub-label">
              <ArrowDownLeft size={14} className="text-emerald" aria-hidden="true" />
              Earned
            </span>
            <strong className="wallet-sub-value text-emerald tabular-nums">
              +{summary.earned} cr
            </strong>
          </div>

          <div className="wallet-sub-stat">
            <span className="wallet-sub-label">
              <ArrowUpRight size={14} className="text-rose" aria-hidden="true" />
              Spent
            </span>
            <strong className="wallet-sub-value text-rose tabular-nums">
              -{summary.spent} cr
            </strong>
          </div>

          <div className="wallet-sub-stat">
            <span className="wallet-sub-label">
              <RefreshCw size={14} className="text-amber" aria-hidden="true" />
              Refunded
            </span>
            <strong className="wallet-sub-value text-amber tabular-nums">
              +{summary.refunded} cr
            </strong>
          </div>
        </div>
      </div>

      <div className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Transaction History</h2>
          {memberTransactions.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportCsv}
            >
              <Download size={14} aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          )}
        </div>

        {memberTransactions.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No transactions yet"
            description={`${currentMember.name} starts with ${currentMember.startingCredits} credits.`}
            action={
              <button type="button" className="btn btn-primary" onClick={onGoToMarketplace}>
                Explore Marketplace
              </button>
            }
          />
        ) : (
          <>
            <div className="table-responsive desktop-table">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Date &amp; Time</th>
                    <th scope="col">Type</th>
                    <th scope="col">Booking</th>
                    <th scope="col">Details</th>
                    <th scope="col" className="text-right">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {memberTransactions.map((tx) => {
                    const isPositive = tx.amount > 0;
                    const isZero = tx.amount === 0;
                    return (
                      <tr key={tx.id}>
                        <td className="whitespace-nowrap text-secondary">
                          {formatDateTimeLocal(tx.createdAt)}
                        </td>
                        <td>
                          <StatusBadge label={tx.type} />
                        </td>
                        <td>
                          <span className="mono-id">{tx.bookingId}</span>
                        </td>
                        <td>{tx.description}</td>
                        <td className="text-right whitespace-nowrap">
                          <span
                            className={`tx-amount tabular-nums ${
                              isZero
                                ? 'text-muted'
                                : isPositive
                                ? 'text-emerald'
                                : 'text-rose'
                            }`}
                          >
                            {isPositive ? `+${tx.amount}` : tx.amount} cr
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mobile-card-list">
              {memberTransactions.map((tx) => {
                const isPositive = tx.amount > 0;
                const isZero = tx.amount === 0;
                return (
                  <div key={tx.id} className="mobile-ledger-item">
                    <div className="mobile-ledger-top">
                      <StatusBadge label={tx.type} />
                      <span
                        className={`tx-amount tabular-nums ${
                          isZero ? 'text-muted' : isPositive ? 'text-emerald' : 'text-rose'
                        }`}
                      >
                        {isPositive ? `+${tx.amount}` : tx.amount} cr
                      </span>
                    </div>
                    <p className="mobile-ledger-desc">{tx.description}</p>
                    <div className="mobile-ledger-meta">
                      <span className="mono-id">{tx.bookingId}</span>
                      <span>{formatDateTimeLocal(tx.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
