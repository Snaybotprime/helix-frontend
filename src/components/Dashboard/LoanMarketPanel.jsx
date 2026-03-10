import { useState } from 'react';
import useLoanMarketData from '../../hooks/useLoanMarketData';
import { useHelixData } from '../../context/HelixDataContext';
import LendModal from './LendModal';

const actionButtonClass =
  'py-1.5 px-3 rounded font-mono text-xs font-medium border border-border text-secondary hover:border-accent hover:text-accent hover:bg-accent/5 transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:text-secondary';

function formatAmount(value, maximumFractionDigits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0.00';
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits });
}

function truncateParty(party) {
  if (!party || typeof party !== 'string') return '—';
  if (party.length <= 16) return party;
  return `${party.slice(0, 8)}...${party.slice(-6)}`;
}

export default function LoanMarketPanel() {
  const { myRequests, fillableRequests, marketStats, loading, error } = useLoanMarketData();
  const { refreshData } = useHelixData();
  const [lendModalOpen, setLendModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);

  const handleLendClose = () => {
    setLendModalOpen(false);
    setSelectedRequest(null);
  };

  const handleLendSuccess = async () => {
    await refreshData?.();
    setLendModalOpen(false);
    setSelectedRequest(null);
  };

  let panelContent;

  if (loading) {
    panelContent = (
      <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
    );
  } else if (error) {
    panelContent = (
      <div className="py-4">
        <p className="text-secondary text-sm font-sans text-danger">{error}</p>
      </div>
    );
  } else if (myRequests.length === 0 && fillableRequests.length === 0) {
    panelContent = (
      <div className="py-8 text-center">
        <p className="text-secondary text-sm font-sans">No open requests.</p>
        <p className="text-muted text-xs font-sans mt-1">Create a borrow request from the pCC Position panel.</p>
      </div>
    );
  } else {
    const stats = marketStats || {};
    panelContent = (
      <>
        {/* Market stats */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-canvas rounded p-2">
            <div className="text-muted text-xs font-sans">Open Requests</div>
            <div className="text-foreground text-sm font-mono">{stats.totalOpenRequests ?? 0}</div>
          </div>
          <div className="bg-canvas rounded p-2">
            <div className="text-muted text-xs font-sans">Active Loans</div>
            <div className="text-foreground text-sm font-mono">{stats.totalActiveLoans ?? 0}</div>
          </div>
          <div className="bg-canvas rounded p-2">
            <div className="text-muted text-xs font-sans">Avg Rate (bps)</div>
            <div className="text-foreground text-sm font-mono">
              {Number.isFinite(stats.avgInterestRate) ? Math.round(stats.avgInterestRate) : '—'}
            </div>
          </div>
        </div>

        {/* My requests */}
        {myRequests.length > 0 && (
          <div className="border-t border-border pt-3 mb-4">
            <div className="text-muted text-xs font-sans mb-2">My requests</div>
            <div className="space-y-2">
              {myRequests.map((req) => (
                <div
                  key={req.contractId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 bg-canvas rounded border border-border"
                >
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono">
                    <span className="text-foreground">{formatAmount(req.pccAmount)} pCC</span>
                    <span className="text-muted">{formatAmount(req.requestedAmount)} requested</span>
                    <span className="text-muted">{req.maxInterestRateBps} bps max</span>
                    <span className="text-muted">{req.requestedDurationDays} days</span>
                    <span className="text-muted">ratio: {req.collateralRatio > 0 ? req.collateralRatio.toFixed(2) : '—'}x</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fillable requests */}
        {fillableRequests.length > 0 && (
          <div className="border-t border-border pt-3">
            <div className="text-muted text-xs font-sans mb-2">Requests you can fill</div>
            <div className="space-y-2">
              {fillableRequests.map((req) => (
                <div
                  key={req.contractId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 bg-canvas rounded border border-border"
                >
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono">
                    <span className="text-muted" title={req.borrower}>{truncateParty(req.borrower)}</span>
                    <span className="text-foreground">{formatAmount(req.pccAmount)} pCC</span>
                    <span className="text-foreground">{formatAmount(req.requestedAmount)}</span>
                    <span className="text-muted">{req.maxInterestRateBps} bps</span>
                    <span className="text-muted">{req.requestedDurationDays} days</span>
                    <span className="text-muted">{req.collateralRatio > 0 ? `${req.collateralRatio.toFixed(2)}x` : '—'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRequest(req);
                      setLendModalOpen(true);
                    }}
                    className={actionButtonClass}
                  >
                    Lend
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <div className="px-4 pb-4 pt-2">
        {panelContent}
      </div>
      <LendModal
        isOpen={lendModalOpen}
        onClose={handleLendClose}
        loanRequest={selectedRequest}
        onSuccess={handleLendSuccess}
      />
    </>
  );
}
