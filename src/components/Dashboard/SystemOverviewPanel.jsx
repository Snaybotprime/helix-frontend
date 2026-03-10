import { useProtocolData } from '../../hooks/useProtocolData';

function formatNumber(value, suffix = '') {
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}${suffix}`;
}

function StatCard({ label, value }) {
  return (
    <div className="border border-border rounded px-3 py-3">
      <div className="text-muted text-xs font-sans mb-1">{label}</div>
      <div className="text-foreground text-sm font-mono">{value}</div>
    </div>
  );
}

function StatusBadge({ label, value, tone }) {
  return (
    <span className={`inline-flex items-center gap-2 px-3 py-1 rounded border border-border bg-canvas text-xs font-mono ${tone}`}>
      <span>{label}:</span>
      <span>{value}</span>
    </span>
  );
}

export default function SystemOverviewPanel() {
  const {
    totalVaults,
    totalLockedCC,
    totalUnlockedCC,
    totalPCCMinted,
    totalLifetimeEarnings,
    tvl,
    complianceDistribution,
    tierDistribution,
    loading,
  } = useProtocolData();

  if (loading) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
      </div>
    );
  }

  return (
    <div className="px-4 pb-4 pt-2">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard label="Total Vaults" value={String(totalVaults)} />
        <StatCard label="TVL" value={formatNumber(tvl, ' CC')} />
        <StatCard label="Total CC Locked" value={formatNumber(totalLockedCC, ' CC')} />
        <StatCard label="Total CC Unlocked" value={formatNumber(totalUnlockedCC, ' CC')} />
        <StatCard label="Total pCC Minted" value={formatNumber(totalPCCMinted)} />
        <StatCard label="Lifetime Earnings" value={formatNumber(totalLifetimeEarnings, ' CC')} />
      </div>

      <div className="mt-4 pt-4 border-t border-border">
        <div className="text-muted text-xs font-sans mb-2">Compliance Distribution</div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge label="Compliant" value={complianceDistribution.compliant} tone="text-success" />
          <StatusBadge label="Grace Period" value={complianceDistribution.gracePeriod} tone="text-warning" />
          <StatusBadge label="Weight Removed" value={complianceDistribution.weightRemoved} tone="text-danger" />
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-border">
        <div className="text-muted text-xs font-sans mb-2">Tier Distribution</div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-mono text-foreground">
          <span>None: {tierDistribution[0] ?? 0}</span>
          <span>Tier 1: {tierDistribution[1] ?? 0}</span>
          <span>Tier 2: {tierDistribution[2] ?? 0}</span>
          <span>Tier 3: {tierDistribution[3] ?? 0}</span>
          <span>Tier 4: {tierDistribution[4] ?? 0}</span>
        </div>
      </div>
    </div>
  );
}
