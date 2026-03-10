import { useComplianceData } from '../../hooks/useComplianceData';
import { useState } from 'react';
import { useHelixData } from '../../context/HelixDataContext';
import ComplianceDepositModal from './ComplianceDepositModal';
import WithdrawModal from './WithdrawModal';

const TIER_LABELS = {
  0: 'No Lock',
  1: 'Tier 1',
  2: 'Tier 2',
  3: 'Tier 3',
  4: 'Tier 4',
};

const TIER_COLORS = {
  0: 'text-muted',
  1: 'text-secondary',
  2: 'text-accent',
  3: 'text-success',
  4: 'text-warning',
};

function Stat({ label, value, mono = true }) {
  return (
    <div>
      <div className="text-muted text-xs font-sans mb-1">{label}</div>
      <div className={`text-primary text-lg font-semibold ${mono ? 'font-mono' : 'font-sans'}`}>
        {value}
      </div>
    </div>
  );
}

export default function ComplianceStatusPanel() {
  const { complianceSummary, loading } = useComplianceData();
  const [activeModal, setActiveModal] = useState(null);
  const { refreshData } = useHelixData();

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

  if (!complianceSummary) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="py-4">
          <p className="text-secondary text-sm font-sans">No compliance vault found.</p>
          <p className="text-muted text-xs font-sans mt-1">Deploy a Compliance Vault to get started.</p>
        </div>
      </div>
    );
  }

  const s = complianceSummary;
  const tierLabel = TIER_LABELS[s.lockTier] ?? `Tier ${s.lockTier}`;
  const tierColor = TIER_COLORS[s.lockTier] ?? 'text-secondary';
  const lockPct = (s.lockPercentage * 100).toFixed(1);
  const requiredPct = (s.requiredPercentage * 100).toFixed(1);

  return (
    <>
      <div className="px-4 pb-4 pt-2">
        <div className="mb-4">
          <div className="flex justify-between text-xs font-sans mb-1">
            <span className="text-muted">Lock: {lockPct}%</span>
            <span className="text-muted">Required: {requiredPct}%</span>
          </div>
          <div className="h-1.5 bg-border rounded-full overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all duration-500"
              style={{ width: `${Math.min(parseFloat(lockPct), 100)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <Stat label="Locked CC" value={s.lockedCC.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
          <Stat label="Available Balance" value={(s.unlockedCC ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} />
          <Stat label="Lifetime Earnings" value={s.lifetimeEarnings.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
          <Stat label="pCC Minted" value={s.pccMinted.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
          <Stat label="Weight Multiplier" value={`${s.weightMultiplier.toFixed(1)}×`} />
          <Stat label="Active Vestings" value={String(s.vestingCount)} />
          <Stat label="Vault ID" value={s.vaultId ? `${s.vaultId.slice(0, 8)}...` : '—'} mono />
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-border">
          <button
            onClick={() => setActiveModal('deposit')}
            className="w-full py-2 rounded-lg font-mono font-medium text-sm tracking-wide border border-accent/40 text-accent hover:border-accent hover:text-accent hover:bg-accent/5 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:text-secondary disabled:hover:bg-transparent"
          >
            Deposit
          </button>
          <button
            onClick={() => setActiveModal('withdraw')}
            disabled={!s.unlockedCC || s.unlockedCC <= 0}
            className="w-full py-2 rounded-lg font-mono font-medium text-sm tracking-wide border border-border text-secondary hover:border-accent hover:text-accent hover:bg-accent/5 transition-all duration-300 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:text-secondary disabled:hover:bg-transparent"
            title={(!s.unlockedCC || s.unlockedCC <= 0) ? 'No unlocked CC available' : ''}
          >
            Withdraw
          </button>
        </div>
      </div>

      <ComplianceDepositModal
        isOpen={activeModal === 'deposit'}
        onClose={() => setActiveModal(null)}
        complianceSummary={complianceSummary}
        onSuccess={handleSuccess}
        initialTab="deposit"
      />
      <WithdrawModal
        isOpen={activeModal === 'withdraw'}
        onClose={() => setActiveModal(null)}
        complianceSummary={complianceSummary}
        onSuccess={handleSuccess}
      />
    </>
  );
}
