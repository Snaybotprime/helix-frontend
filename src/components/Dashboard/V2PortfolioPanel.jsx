import { useState } from 'react';
import { useComplianceData } from '../../hooks/useComplianceData';
import { useYieldData } from '../../hooks/useYieldData';
import { usePCCData } from '../../hooks/usePCCData';
import { useHelixData } from '../../context/HelixDataContext';
import MintPCCModal from './MintPCCModal';
import ComplianceDepositModal from './ComplianceDepositModal';

function PositionRow({ type, label, value, sublabel }) {
  return (
    <div className="flex justify-between items-center py-2.5 border-b border-border last:border-b-0">
      <div>
        <div className="text-foreground text-sm font-sans">{label}</div>
        {sublabel && <div className="text-muted text-xs font-sans mt-0.5">{sublabel}</div>}
      </div>
      <div className="text-right">
        <div className="text-primary text-base font-semibold font-mono">{value}</div>
        <div className="text-muted text-xs font-mono">{type}</div>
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

  const handleSuccess = async () => {
    if (refreshData) await refreshData();
  };

  if (loading) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
      </div>
    );
  }

  const hasCompliance = complianceSummary != null;
  const hasYield = yieldSummary != null && yieldSummary.vaults.length > 0;

  if (!hasCompliance && !hasYield) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="py-4">
          <p className="text-secondary text-sm font-sans">No positions yet.</p>
          <p className="text-muted text-xs font-sans mt-1">Deploy a vault to see your portfolio.</p>
        </div>
      </div>
    );
  }

  const canMint = hasCompliance && (complianceSummary.lockTier ?? 0) > 0 && (pccSummary?.eligibleToMint ?? 0) > 0;

  return (
    <>
      <div className="px-4 pb-4 pt-2">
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
              label="Total pCC Minted"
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

        <div className="mt-3 pt-3 border-t border-border flex justify-between">
          <span className="text-muted text-xs font-sans">Positions</span>
          <span className="text-foreground text-xs font-mono">
            {(hasCompliance ? 1 : 0) + (hasYield ? yieldSummary.vaults.length : 0)}
          </span>
        </div>

        <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-border">
          {hasCompliance && (
            <button
              onClick={() => setActiveModal('lock')}
              className="w-full py-2 rounded-lg font-mono font-medium text-sm tracking-wide border border-accent/40 text-accent hover:border-accent hover:text-accent hover:bg-accent/5 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:text-secondary disabled:hover:bg-transparent"
            >
              Lock
            </button>
          )}
          <button
            onClick={() => setActiveModal('mint')}
            disabled={!canMint}
            className="w-full py-2 rounded-lg font-mono font-medium text-sm tracking-wide border border-border text-secondary hover:border-accent hover:text-accent hover:bg-accent/5 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:text-secondary disabled:hover:bg-transparent"
            title={!hasCompliance ? 'No vault' : (complianceSummary.lockTier ?? 0) <= 0 ? 'Lock CC at a tier first' : (pccSummary?.eligibleToMint ?? 0) <= 0 ? 'No eligible amount to mint' : ''}
          >
            Mint pCC
          </button>
        </div>
      </div>

      {hasCompliance && (
        <ComplianceDepositModal
          isOpen={activeModal === 'lock'}
          onClose={() => setActiveModal(null)}
          complianceSummary={complianceSummary}
          onSuccess={handleSuccess}
          initialTab="lock"
        />
      )}
      <MintPCCModal
        isOpen={activeModal === 'mint'}
        onClose={() => setActiveModal(null)}
        complianceSummary={complianceSummary}
        onSuccess={handleSuccess}
      />
    </>
  );
}
