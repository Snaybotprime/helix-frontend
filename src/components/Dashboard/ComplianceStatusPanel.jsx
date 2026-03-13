import { useComplianceData } from '../../hooks/useComplianceData';
import { useState } from 'react';
import { useHelixData } from '../../context/HelixDataContext';
import ComplianceDepositModal from './ComplianceDepositModal';
import WithdrawModal from './WithdrawModal';

const TIER_CONFIG = {
  0: { label: 'No Lock', color: 'var(--color-muted)' },
  1: { label: 'Tier 1', color: 'var(--color-secondary)' },
  2: { label: 'Tier 2', color: 'var(--accent)' },
  3: { label: 'Tier 3', color: 'var(--color-success)' },
  4: { label: 'Tier 4', color: 'var(--color-warning)' },
};

function Stat({ label, value }) {
  return (
    <div className="stat-block">
      <div className="label-mono text-[9px] mb-1.5">{label}</div>
      <div className="text-foreground text-[15px] font-bold font-mono leading-none">
        {value}
      </div>
    </div>
  );
}

export default function ComplianceStatusPanel() {
  const { complianceSummary, loading } = useComplianceData();
  const [activeModal, setActiveModal] = useState(null);
  const { refreshData } = useHelixData();

  const handleSuccess = async () => { if (refreshData) await refreshData(); };

  if (loading) {
    return (
      <div className="px-4 py-6">
        <div className="space-y-3">
          <div className="h-4 w-24 rounded bg-elevated animate-pulse" />
          <div className="h-8 w-32 rounded bg-elevated animate-pulse" />
          <div className="h-1 w-full rounded bg-elevated animate-pulse" />
        </div>
      </div>
    );
  }

  if (!complianceSummary) {
    return (
      <div className="px-4 py-6 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-accent-muted flex items-center justify-center mb-3">
          <span className="text-accent text-lg">⬡</span>
        </div>
        <p className="text-secondary text-[13px] font-medium mb-1">No Compliance Vault</p>
        <p className="text-muted text-[11px]">Deploy a vault to get started</p>
      </div>
    );
  }

  const s = complianceSummary;
  const tier = TIER_CONFIG[s.lockTier] ?? TIER_CONFIG[0];
  const lockPct = (s.lockPercentage * 100).toFixed(1);
  const requiredPct = (s.requiredPercentage * 100).toFixed(1);

  return (
    <>
      <div className="px-4 py-3">
        {/* Tier + ID header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full" style={{ background: tier.color }} />
            <span className="text-[13px] font-semibold" style={{ color: tier.color }}>
              {tier.label}
            </span>
          </div>
          {s.vaultId && (
            <span className="text-[10px] font-mono text-muted">
              {s.vaultId.slice(0, 6)}...{s.vaultId.slice(-4)}
            </span>
          )}
        </div>

        {/* Lock progress */}
        <div className="mb-5">
          <div className="flex justify-between items-baseline mb-2">
            <span className="text-foreground text-2xl font-bold font-mono">{lockPct}%</span>
            <span className="text-muted text-[10px] font-mono">/ {requiredPct}% required</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${Math.min(parseFloat(lockPct), 100)}%` }}
            />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <Stat label="Locked CC" value={s.lockedCC.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
          <Stat label="Available" value={(s.unlockedCC ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} />
          <Stat label="Earnings" value={s.lifetimeEarnings.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
          <Stat label="pCC Minted" value={s.pccMinted.toLocaleString(undefined, { maximumFractionDigits: 2 })} />
        </div>

        {/* Bottom row: weight + vestings */}
        <div className="flex gap-2 mb-4">
          <div className="stat-block flex-1 text-center">
            <div className="label-mono text-[9px] mb-1">Weight</div>
            <div className="text-foreground text-sm font-bold font-mono">{s.weightMultiplier.toFixed(1)}×</div>
          </div>
          <div className="stat-block flex-1 text-center">
            <div className="label-mono text-[9px] mb-1">Vestings</div>
            <div className="text-foreground text-sm font-bold font-mono">{s.vestingCount}</div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button onClick={() => setActiveModal('deposit')} className="btn btn-primary btn-sm flex-1">
            Deposit
          </button>
          <button
            onClick={() => setActiveModal('withdraw')}
            disabled={!s.unlockedCC || s.unlockedCC <= 0}
            className="btn btn-ghost btn-sm flex-1"
          >
            Withdraw
          </button>
        </div>
      </div>

      <ComplianceDepositModal isOpen={activeModal === 'deposit'} onClose={() => setActiveModal(null)} complianceSummary={complianceSummary} onSuccess={handleSuccess} initialTab="deposit" />
      <WithdrawModal isOpen={activeModal === 'withdraw'} onClose={() => setActiveModal(null)} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
    </>
  );
}
