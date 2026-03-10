import { useState } from 'react';
import { useVestingData } from '../../hooks/useVestingData';
import { usePCCData } from '../../hooks/usePCCData';
import { useComplianceData } from '../../hooks/useComplianceData';
import { useHelixData } from '../../context/HelixDataContext';
import UnlockModal from './UnlockModal';

function VestingEntry({ entry }) {
  const pct = entry.totalAmount > 0
    ? ((entry.cumulativeUnlocked / entry.totalAmount) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="py-3 border-b border-border last:border-b-0">
      <div className="flex justify-between items-baseline mb-2">
        <span className="text-foreground text-sm font-mono">
          {entry.vaultId ? `${entry.vaultId.slice(0, 8)}...` : 'Vesting'}
        </span>
        <span className={`text-xs font-mono ${entry.isComplete ? 'text-success' : 'text-accent'}`}>
          {entry.isComplete ? 'Complete' : `${entry.daysRemaining}d remaining`}
        </span>
      </div>

      <div className="h-1 bg-border rounded-full overflow-hidden mb-2">
        <div
          className={`h-full rounded-full transition-all duration-500 ${entry.isComplete ? 'bg-success' : 'bg-accent'}`}
          style={{ width: `${Math.min(parseFloat(pct), 100)}%` }}
        />
      </div>

      <div className="flex justify-between text-xs">
        <span className="text-muted font-sans">
          Unlocked:
          {' '}
          <span className="text-foreground font-mono">
            {entry.cumulativeUnlocked.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </span>
        </span>
        <span className="text-muted font-sans">
          Total:
          {' '}
          <span className="text-foreground font-mono">
            {entry.totalAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </span>
        </span>
      </div>
    </div>
  );
}

export default function VestingTracker() {
  const { vestingEntries, totalVesting, totalUnlocked, loading } = useVestingData();
  const { pccSummary } = usePCCData();
  const { complianceSummary } = useComplianceData();
  const { refreshData } = useHelixData();
  const [showUnlockModal, setShowUnlockModal] = useState(false);

  const handleUnlockSuccess = async () => {
    if (refreshData) await refreshData();
  };

  if (loading) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
      </div>
    );
  }

  if (vestingEntries.length === 0) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="py-4">
          <p className="text-secondary text-sm font-sans">No active vestings.</p>
          <p className="text-muted text-xs font-sans mt-1">Vesting schedules appear when CC is unlocked from a Compliance Vault.</p>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="px-4 pb-4 pt-2">
      <div className="flex justify-end mb-2">
        <span className="text-xs font-mono text-secondary">
          {vestingEntries.length}
          {' '}
          active
        </span>
      </div>
      <div className="flex gap-6 mb-3 pb-3 border-b border-border">
        <div>
          <div className="text-muted text-xs font-sans">Total Vesting</div>
          <div className="text-foreground text-sm font-mono">
            {totalVesting.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            {' '}
            CC
          </div>
        </div>
        <div>
          <div className="text-muted text-xs font-sans">Total Unlocked</div>
          <div className="text-foreground text-sm font-mono">
            {totalUnlocked.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            {' '}
            CC
          </div>
        </div>
        <div>
          <div className="text-muted text-xs font-sans">pCC Balance</div>
          <div className="text-foreground text-sm font-mono">
            {(pccSummary?.totalMinted ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {vestingEntries.map((entry) => (
        <VestingEntry key={entry.contractId} entry={entry} />
      ))}

      <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-border">
        <button
          onClick={() => setShowUnlockModal(true)}
          disabled={!complianceSummary?.lockedCC || complianceSummary.lockedCC <= 0}
          className="w-full py-2 rounded-lg font-mono font-medium text-sm tracking-wide border border-border text-secondary hover:border-accent hover:text-accent hover:bg-accent/5 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:text-secondary disabled:hover:bg-transparent"
          title={(!complianceSummary?.lockedCC || complianceSummary.lockedCC <= 0) ? 'No locked CC to unlock' : ''}
        >
          Initiate Unlock
        </button>
      </div>
    </div>

    <UnlockModal
      isOpen={showUnlockModal}
      onClose={() => setShowUnlockModal(false)}
      complianceSummary={complianceSummary}
      onSuccess={handleUnlockSuccess}
    />
    </>
  );
}
