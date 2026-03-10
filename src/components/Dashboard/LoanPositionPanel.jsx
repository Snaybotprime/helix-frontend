import { useState } from 'react';
import useLoanData from '../../hooks/useLoanData';
import { useHelixData } from '../../context/HelixDataContext';
import RepayModal from './RepayModal';

const actionButtonClass =
  'py-1.5 px-3 rounded font-mono text-xs font-medium border border-border text-secondary hover:border-accent hover:text-accent hover:bg-accent/5 transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:text-secondary';

function formatAmount(value, maximumFractionDigits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0.00';
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits });
}

function formatTime(value) {
  if (!value) return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  return String(value).slice(0, 10) || '—';
}

export default function LoanPositionPanel() {
  const { borrowedLoans, lentLoans, totalBorrowed, totalLent, totalInterestAccrued, loading, error } = useLoanData();
  const { refreshData } = useHelixData();
  const [repayModalOpen, setRepayModalOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState(null);

  const handleRepayClose = () => {
    setRepayModalOpen(false);
    setSelectedLoan(null);
  };

  const handleRepaySuccess = async () => {
    await refreshData?.();
    setRepayModalOpen(false);
    setSelectedLoan(null);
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
  } else if (borrowedLoans.length === 0 && lentLoans.length === 0) {
    panelContent = (
      <div className="py-8 text-center">
        <p className="text-secondary text-sm font-sans">No active loans.</p>
        <p className="text-muted text-xs font-sans mt-1">Borrow against pCC or lend into requests from the Loan Market.</p>
      </div>
    );
  } else {
    panelContent = (
      <>
        {/* Totals */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-canvas rounded p-2">
            <div className="text-muted text-xs font-sans">Total Borrowed</div>
            <div className="text-foreground text-sm font-mono">{formatAmount(totalBorrowed)}</div>
          </div>
          <div className="bg-canvas rounded p-2">
            <div className="text-muted text-xs font-sans">Total Lent</div>
            <div className="text-foreground text-sm font-mono">{formatAmount(totalLent)}</div>
          </div>
          <div className="bg-canvas rounded p-2">
            <div className="text-muted text-xs font-sans">Interest Accrued</div>
            <div className="text-warning text-sm font-mono">{formatAmount(totalInterestAccrued)}</div>
          </div>
        </div>

        {/* Borrowed */}
        {borrowedLoans.length > 0 && (
          <div className="border-t border-border pt-3 mb-4">
            <div className="text-muted text-xs font-sans mb-2">Borrowed</div>
            <div className="space-y-2">
              {borrowedLoans.map((loan) => (
                <div
                  key={loan.contractId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 bg-canvas rounded border border-border"
                >
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono">
                    <span className="text-foreground">{formatAmount(loan.loanAmount)}</span>
                    <span className="text-muted">accrued: {formatAmount(loan.interestAccrued)}</span>
                    <span className="text-muted">repaid: {formatAmount(loan.repaidAmount)}</span>
                    <span className="text-secondary">{loan.loanStatus}</span>
                    <span className="text-muted">maturity: {formatTime(loan.maturityTime)}</span>
                    <span className="text-muted">{loan.interestRateBps} bps</span>
                    <span className="text-muted">pCC: {formatAmount(loan.pccPledged)}</span>
                  </div>
                  {!loan.isClosed && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLoan(loan);
                        setRepayModalOpen(true);
                      }}
                      className={actionButtonClass}
                    >
                      Repay
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Lent */}
        {lentLoans.length > 0 && (
          <div className="border-t border-border pt-3">
            <div className="text-muted text-xs font-sans mb-2">Lent</div>
            <div className="space-y-2">
              {lentLoans.map((loan) => (
                <div
                  key={loan.contractId}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 px-3 bg-canvas rounded border border-border"
                >
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono">
                    <span className="text-foreground">{formatAmount(loan.loanAmount)}</span>
                    <span className="text-muted">accrued: {formatAmount(loan.interestAccrued)}</span>
                    <span className="text-muted">repaid: {formatAmount(loan.repaidAmount)}</span>
                    <span className="text-secondary">{loan.loanStatus}</span>
                    <span className="text-muted">maturity: {formatTime(loan.maturityTime)}</span>
                    <span className="text-muted">{loan.interestRateBps} bps</span>
                    <span className="text-muted">pCC: {formatAmount(loan.pccPledged)}</span>
                  </div>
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
      <RepayModal
        isOpen={repayModalOpen}
        onClose={handleRepayClose}
        loan={selectedLoan}
        onSuccess={handleRepaySuccess}
      />
    </>
  );
}
