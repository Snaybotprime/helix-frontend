import { useState } from 'react';
import { usePCCData } from '../../hooks/usePCCData';
import { useComplianceData } from '../../hooks/useComplianceData';
import { useHelixData } from '../../context/HelixDataContext';
import BurnPCCModal from './BurnPCCModal';
import BorrowModal from './BorrowModal';

function Metric({ label, value, color = 'text-foreground' }) {
  return (
    <div>
      <div className="text-muted text-xs font-sans mb-1">{label}</div>
      <div className={`text-lg font-semibold font-mono ${color}`}>{value}</div>
    </div>
  );
}

const actionButtonClass =
  'w-full py-2 rounded-lg font-mono font-medium text-sm tracking-wide border border-border text-secondary hover:border-accent hover:text-accent hover:bg-accent/5 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:text-secondary disabled:hover:bg-transparent';

export default function PCCPositionPanel() {
  const { pccSummary, loading } = usePCCData();
  const { complianceSummary } = useComplianceData();
  const { refreshData } = useHelixData();
  const [activeModal, setActiveModal] = useState(null);

  const handleSuccess = async () => {
    await refreshData?.();
  };

  let panelContent;
  let headerRight = null;

  if (loading) {
    panelContent = (
      <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
    );
  } else if (!pccSummary || (pccSummary.totalMinted === 0 && pccSummary.eligibleToMint === 0)) {
    panelContent = (
      <div className="py-4">
        <p className="text-secondary text-sm font-sans">No pCC tokens found.</p>
        <p className="text-muted text-xs font-sans mt-1">Lock CC in a Compliance Vault to become eligible for pCC minting.</p>
      </div>
    );
  } else {
    const s = pccSummary;
    headerRight = (
      <span className="text-xs font-mono text-accent">
        {s.totalMinted.toLocaleString(undefined, { maximumFractionDigits: 2 })} pCC
      </span>
    );
    panelContent = (
      <>
        {/* Summary metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <Metric label="Total Minted" value={s.totalMinted.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
          <Metric label="Pledged to Lending" value={s.totalPledged.toLocaleString(undefined, { maximumFractionDigits: 2 })} color="text-warning" />
          <Metric label="Free (Unpledged)" value={s.totalFree.toLocaleString(undefined, { maximumFractionDigits: 2 })} color="text-success" />
          <Metric label="Eligible to Mint" value={s.eligibleToMint.toLocaleString(undefined, { maximumFractionDigits: 2 })} color="text-accent" />
        </div>

        {/* Utilization bar — pledged vs free out of total minted */}
        {s.totalMinted > 0 && (
          <div className="mb-4">
            <div className="flex justify-between text-xs font-sans mb-1">
              <span className="text-muted">Pledged: {((s.totalPledged / s.totalMinted) * 100).toFixed(1)}%</span>
              <span className="text-muted">Free: {((s.totalFree / s.totalMinted) * 100).toFixed(1)}%</span>
            </div>
            <div className="h-1.5 bg-border rounded-full overflow-hidden flex">
              <div
                className="h-full bg-warning rounded-l-full"
                style={{ width: `${(s.totalPledged / s.totalMinted) * 100}%` }}
              />
              <div
                className="h-full bg-success rounded-r-full"
                style={{ width: `${(s.totalFree / s.totalMinted) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Token list */}
        {s.tokens.length > 0 && (
          <div className="border-t border-border pt-3">
            <div className="text-muted text-xs font-sans mb-2">Tokens</div>
            {s.tokens.map((token) => (
              <div key={token.contractId} className="flex justify-between items-baseline py-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-secondary text-xs font-mono">
                    {token.tokenId ? `${token.tokenId.slice(0, 8)}...` : '—'}
                  </span>
                  {token.pledged && (
                    <span className="text-warning text-xs font-mono">pledged</span>
                  )}
                </div>
                <span className="text-foreground text-xs font-mono">
                  {token.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })} pCC
                </span>
              </div>
            ))}
          </div>
        )}

        {/* pCC Actions */}
        <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-border">
          <button
            onClick={() => setActiveModal('borrow')}
            disabled={!complianceSummary || s.totalFree <= 0}
            className={actionButtonClass}
            title={!complianceSummary ? 'No vault' : s.totalFree <= 0 ? 'No unpledged pCC to borrow against' : ''}
          >
            Borrow
          </button>
          <button
            onClick={() => setActiveModal('burn')}
            disabled={s.totalMinted <= 0}
            className={actionButtonClass}
            title={s.totalMinted <= 0 ? 'No pCC to redeem' : ''}
          >
            Redeem pCC for CC
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="px-4 pb-4 pt-2">
        <div className="flex justify-end mb-2">
          {headerRight}
        </div>
        {panelContent}
      </div>
      <BorrowModal
        isOpen={activeModal === 'borrow'}
        onClose={() => setActiveModal(null)}
        complianceSummary={complianceSummary}
        onSuccess={handleSuccess}
      />
      <BurnPCCModal
        isOpen={activeModal === 'burn'}
        onClose={() => setActiveModal(null)}
        complianceSummary={complianceSummary}
        onSuccess={handleSuccess}
      />
    </>
  );
}
