import { useState } from 'react';
import { usePCCData } from '../../hooks/usePCCData';
import { useComplianceData } from '../../hooks/useComplianceData';
import { useHelixData } from '../../context/HelixDataContext';
import BurnPCCModal from './BurnPCCModal';
import BorrowModal from './BorrowModal';

function Metric({ label, value, color }) {
  return (
    <div className="stat-block">
      <div className="label-mono text-[9px] mb-1.5">{label}</div>
      <div className={`text-[15px] font-bold font-mono leading-none ${color || 'text-foreground'}`}>
        {value}
      </div>
    </div>
  );
}

export default function PCCPositionPanel() {
  const { pccSummary, loading } = usePCCData();
  const { complianceSummary } = useComplianceData();
  const { refreshData } = useHelixData();
  const [activeModal, setActiveModal] = useState(null);

  const handleSuccess = async () => { await refreshData?.(); };

  if (loading) {
    return (
      <div className="px-4 py-6">
        <div className="space-y-3">
          <div className="h-4 w-20 rounded bg-elevated animate-pulse" />
          <div className="h-8 w-28 rounded bg-elevated animate-pulse" />
        </div>
      </div>
    );
  }

  if (!pccSummary || (pccSummary.totalMinted === 0 && pccSummary.eligibleToMint === 0)) {
    return (
      <div className="px-4 py-6 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-accent-muted flex items-center justify-center mb-3">
          <span className="text-accent text-lg">◎</span>
        </div>
        <p className="text-secondary text-[13px] font-medium mb-1">No pCC Tokens</p>
        <p className="text-muted text-[11px]">Lock CC to become eligible for minting</p>
      </div>
    );
  }

  const s = pccSummary;
  const pledgedPct = s.totalMinted > 0 ? ((s.totalPledged / s.totalMinted) * 100) : 0;
  const freePct = s.totalMinted > 0 ? ((s.totalFree / s.totalMinted) * 100) : 0;

  return (
    <>
      <div className="px-4 py-3">
        {/* Hero number */}
        <div className="mb-4">
          <div className="label-mono text-[9px] mb-1">Total pCC</div>
          <div className="text-foreground text-3xl font-bold font-mono leading-none">
            {s.totalMinted.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
        </div>

        {/* Utilization bar */}
        {s.totalMinted > 0 && (
          <div className="mb-4">
            <div className="flex justify-between text-[10px] font-mono mb-1.5">
              <span className="text-warning">Pledged {pledgedPct.toFixed(1)}%</span>
              <span className="text-success">Free {freePct.toFixed(1)}%</span>
            </div>
            <div className="progress-track flex">
              <div className="h-full rounded-l-full bg-warning" style={{ width: `${pledgedPct}%` }} />
              <div className="h-full rounded-r-full bg-success" style={{ width: `${freePct}%` }} />
            </div>
          </div>
        )}

        {/* Metrics grid */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <Metric label="Pledged" value={s.totalPledged.toLocaleString(undefined, { maximumFractionDigits: 2 })} color="text-warning" />
          <Metric label="Free" value={s.totalFree.toLocaleString(undefined, { maximumFractionDigits: 2 })} color="text-success" />
          <Metric label="Eligible to Mint" value={s.eligibleToMint.toLocaleString(undefined, { maximumFractionDigits: 2 })} color="text-accent" />
          <Metric label="Tokens" value={String(s.tokens.length)} />
        </div>

        {/* Token list */}
        {s.tokens.length > 0 && (
          <div className="mb-4">
            <div className="divider mb-2" />
            <div className="space-y-1">
              {s.tokens.map((token) => (
                <div key={token.contractId} className="flex justify-between items-center py-1.5 px-2 rounded-lg hover:bg-elevated transition-colors">
                  <div className="flex items-center gap-2">
                    <span className="text-muted text-[10px] font-mono">
                      {token.tokenId ? `${token.tokenId.slice(0, 6)}…${token.tokenId.slice(-4)}` : '—'}
                    </span>
                    {token.pledged && <span className="badge badge-warning text-[8px]">Pledged</span>}
                  </div>
                  <span className="text-foreground text-[12px] font-mono font-semibold">
                    {token.amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={() => setActiveModal('borrow')}
            disabled={!complianceSummary || s.totalFree <= 0}
            className="btn btn-primary btn-sm flex-1"
          >
            Borrow
          </button>
          <button
            onClick={() => setActiveModal('burn')}
            disabled={s.totalMinted <= 0}
            className="btn btn-ghost btn-sm flex-1"
          >
            Redeem
          </button>
        </div>
      </div>

      <BorrowModal isOpen={activeModal === 'borrow'} onClose={() => setActiveModal(null)} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <BurnPCCModal isOpen={activeModal === 'burn'} onClose={() => setActiveModal(null)} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
    </>
  );
}
