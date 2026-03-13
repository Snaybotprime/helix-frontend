import { useProtocolData } from '../../hooks/useProtocolData';

function fmt(value, suffix = '') {
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}${suffix}`;
}

function StatCard({ label, value }) {
  return (
    <div className="stat-block">
      <div className="label-mono text-[9px] mb-1.5">{label}</div>
      <div className="text-foreground text-[15px] font-bold font-mono leading-none">{value}</div>
    </div>
  );
}

export default function SystemOverviewPanel() {
  const {
    totalVaults, totalLockedCC, totalUnlockedCC,
    totalPCCMinted, totalLifetimeEarnings, tvl,
    complianceDistribution, tierDistribution, loading,
  } = useProtocolData();

  if (loading) {
    return (
      <div className="px-4 py-6">
        <div className="grid grid-cols-3 gap-2">
          {[...Array(6)].map((_, i) => <div key={i} className="h-14 rounded-[10px] bg-elevated animate-pulse" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-3">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-4">
        <StatCard label="Total Vaults" value={String(totalVaults)} />
        <StatCard label="TVL" value={fmt(tvl, ' CC')} />
        <StatCard label="CC Locked" value={fmt(totalLockedCC)} />
        <StatCard label="CC Unlocked" value={fmt(totalUnlockedCC)} />
        <StatCard label="pCC Minted" value={fmt(totalPCCMinted)} />
        <StatCard label="Lifetime Earnings" value={fmt(totalLifetimeEarnings)} />
      </div>

      <div className="divider mb-3" />

      <div className="mb-3">
        <div className="label-mono text-[9px] mb-2">Compliance Status</div>
        <div className="flex gap-2">
          <span className="badge badge-success">{complianceDistribution.compliant} Compliant</span>
          <span className="badge badge-warning">{complianceDistribution.gracePeriod} Grace</span>
          <span className="badge badge-danger">{complianceDistribution.weightRemoved} Removed</span>
        </div>
      </div>

      <div>
        <div className="label-mono text-[9px] mb-2">Tier Distribution</div>
        <div className="flex gap-1">
          {[0, 1, 2, 3, 4].map((tier) => {
            const count = tierDistribution[tier] ?? 0;
            const total = totalVaults || 1;
            const pct = ((count / total) * 100).toFixed(0);
            return (
              <div key={tier} className="flex-1 stat-block text-center py-2">
                <div className="text-muted text-[9px] font-mono mb-0.5">{tier === 0 ? 'None' : `T${tier}`}</div>
                <div className="text-foreground text-xs font-mono font-bold">{count}</div>
                <div className="text-muted text-[8px] font-mono">{pct}%</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
