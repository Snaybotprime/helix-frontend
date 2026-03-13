import { useState } from 'react';
import { useComplianceData } from '../../hooks/useComplianceData';
import { useYieldData } from '../../hooks/useYieldData';
import { usePCCData } from '../../hooks/usePCCData';
import { useHelixData } from '../../context/HelixDataContext';
import MintPCCModal from './MintPCCModal';
import ComplianceDepositModal from './ComplianceDepositModal';

const TYPE_BADGES = {
  Compliance: 'badge-accent',
  Yield: 'badge-warning',
};

function PositionRow({ type, label, value, sublabel }) {
  return (
    <div className="flex justify-between items-center py-2.5 px-3 rounded-xl hover:bg-elevated transition-colors group">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-foreground text-[13px] font-medium">{label}</span>
          <span className={`badge ${TYPE_BADGES[type] || 'badge-accent'} text-[8px]`}>{type}</span>
        </div>
        {sublabel && <div className="text-muted text-[10px] mt-0.5">{sublabel}</div>}
      </div>
      <div className="text-right shrink-0 ml-3">
        <div className="text-foreground text-[15px] font-bold font-mono">{value}</div>
      </div>
    </div>
  );
}

export default function V2PortfolioPanel() {
  const { complianceSummary, loading: compLoading } = useComplianceData();
  const { yieldSummary, loading: yieldLoading } = useYieldData();
  const { pccSummary } = usePCCData();
  const { refreshData } = useHelixData();
  const [activeModal, setActiveModal] = useState(null);

  const loading = compLoading || yieldLoading;
  const handleSuccess = async () => { if (refreshData) await refreshData(); };

  if (loading) {
    return (
      <div className="px-4 py-6">
        <div className="space-y-3">
          <div className="h-4 w-20 rounded bg-elevated animate-pulse" />
          <div className="h-12 w-full rounded-xl bg-elevated animate-pulse" />
          <div className="h-12 w-full rounded-xl bg-elevated animate-pulse" />
        </div>
      </div>
    );
  }

  const hasCompliance = complianceSummary != null;
  const hasYield = yieldSummary != null && yieldSummary.vaults.length > 0;

  if (!hasCompliance && !hasYield) {
    return (
      <div className="px-4 py-6 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-accent-muted flex items-center justify-center mb-3">
          <span className="text-accent text-lg">⊞</span>
        </div>
        <p className="text-secondary text-[13px] font-medium mb-1">No Positions</p>
        <p className="text-muted text-[11px]">Deploy a vault to see your portfolio</p>
      </div>
    );
  }

  const canMint = hasCompliance && (complianceSummary.lockTier ?? 0) > 0 && (pccSummary?.eligibleToMint ?? 0) > 0;
  const positionCount = (hasCompliance ? 1 : 0) + (hasYield ? yieldSummary.vaults.length : 0);

  return (
    <>
      <div className="px-4 py-3">
        {/* Position count */}
        <div className="flex items-center justify-between mb-3">
          <span className="label-mono text-[9px]">{positionCount} Position{positionCount !== 1 ? 's' : ''}</span>
        </div>

        {/* Position rows */}
        <div className="space-y-1 mb-4">
          {hasCompliance && (
            <>
              <PositionRow
                type="Compliance"
                label={`CC Locked — Tier ${complianceSummary.lockTier}`}
                value={`${complianceSummary.lockedCC.toLocaleString(undefined, { maximumFractionDigits: 2 })} CC`}
                sublabel={`${complianceSummary.pccMinted.toLocaleString(undefined, { maximumFractionDigits: 2 })} pCC minted`}
              />
              <PositionRow
                type="Compliance"
                label="Total pCC"
                value={complianceSummary.pccMinted.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              />
            </>
          )}
          {hasYield && yieldSummary.vaults.map((v) => (
            <PositionRow
              key={v.contractId}
              type="Yield"
              label={v.asset || 'Yield Vault'}
              value={`${v.depositedAmount.toLocaleString(undefined, { maximumFractionDigits: 6 })} ${v.asset || ''}`}
              sublabel={`${v.vaultShares.toLocaleString(undefined, { maximumFractionDigits: 4 })} shares`}
            />
          ))}
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          {hasCompliance && (
            <button onClick={() => setActiveModal('lock')} className="btn btn-secondary btn-sm flex-1">
              Lock CC
            </button>
          )}
          <button
            onClick={() => setActiveModal('mint')}
            disabled={!canMint}
            className="btn btn-gradient btn-sm flex-1"
          >
            Mint pCC
          </button>
        </div>
      </div>

      {hasCompliance && (
        <ComplianceDepositModal isOpen={activeModal === 'lock'} onClose={() => setActiveModal(null)} complianceSummary={complianceSummary} onSuccess={handleSuccess} initialTab="lock" />
      )}
      <MintPCCModal isOpen={activeModal === 'mint'} onClose={() => setActiveModal(null)} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
    </>
  );
}
