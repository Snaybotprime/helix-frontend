import { useAggregateLockData } from '../../hooks/useAggregateLockData';
import { useComplianceData } from '../../hooks/useComplianceData';

const TIER_LABELS = { 0: 'No Tier', 1: 'Tier 1', 2: 'Tier 2', 3: 'Tier 3', 4: 'Tier 4' };

export default function AggregateLockView() {
  const { aggregateLock, loading } = useAggregateLockData();
  const { complianceSummary } = useComplianceData();

  if (loading) {
    return (
      <div className="px-4 py-6">
        <div className="space-y-2">
          <div className="h-4 w-20 rounded bg-elevated animate-pulse" />
          <div className="h-2 w-full rounded bg-elevated animate-pulse" />
        </div>
      </div>
    );
  }

  if (!aggregateLock || aggregateLock.vaultCount === 0) {
    return (
      <div className="px-4 py-6 flex flex-col items-center justify-center text-center">
        <p className="text-secondary text-[13px] font-medium mb-1">No Lock Data</p>
        <p className="text-muted text-[11px]">No active locks found</p>
      </div>
    );
  }

  const a = aggregateLock;
  const displayTier = complianceSummary?.lockTier ?? a.effectiveTier;
  const aggPct = (a.aggregatePercentage * 100).toFixed(1);

  return (
    <div className="px-4 py-3">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <span className="badge badge-accent">{TIER_LABELS[displayTier] ?? `Tier ${displayTier}`}</span>
        <span className="text-muted text-[10px] font-mono">{a.vaultCount} vault{a.vaultCount !== 1 ? 's' : ''}</span>
      </div>

      {/* Progress */}
      <div className="mb-4">
        <div className="flex justify-between items-baseline mb-2">
          <span className="text-foreground text-2xl font-bold font-mono">{aggPct}%</span>
          <span className="text-muted text-[10px] font-mono">aggregate lock</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${Math.min(parseFloat(aggPct), 100)}%` }} />
        </div>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="stat-block">
          <div className="label-mono text-[9px] mb-1">Locked</div>
          <div className="text-foreground text-sm font-bold font-mono">{a.totalLocked.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
        </div>
        <div className="stat-block">
          <div className="label-mono text-[9px] mb-1">Earnings</div>
          <div className="text-foreground text-sm font-bold font-mono">{a.totalEarnings.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
        </div>
      </div>

      {/* Sources */}
      {a.sources.length > 0 && (
        <>
          <div className="divider mb-2" />
          <div className="label-mono text-[9px] mb-2">Lock Sources</div>
          <div className="space-y-1">
            {a.sources.map((src, i) => (
              <div key={src.vaultId || i} className="flex justify-between items-center py-1 px-2 rounded-lg hover:bg-elevated transition-colors">
                <span className="text-muted text-[10px] font-mono">
                  {src.vaultId ? `${src.vaultId.slice(0, 6)}…${src.vaultId.slice(-4)}` : `Source ${i + 1}`}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-foreground text-[11px] font-mono font-medium">
                    {src.lockedCC.toLocaleString(undefined, { maximumFractionDigits: 2 })} CC
                  </span>
                  <span className="text-muted text-[9px] font-mono">{src.source}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
