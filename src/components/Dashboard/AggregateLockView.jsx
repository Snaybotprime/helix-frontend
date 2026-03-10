import { useAggregateLockData } from '../../hooks/useAggregateLockData';
import { useComplianceData } from '../../hooks/useComplianceData';

const TIER_LABELS = { 0: 'No Tier', 1: 'Tier 1', 2: 'Tier 2', 3: 'Tier 3', 4: 'Tier 4' };

function Metric({ label, value }) {
  return (
    <div>
      <div className="text-muted text-xs font-sans mb-1">{label}</div>
      <div className="text-primary text-lg font-semibold font-mono">{value}</div>
    </div>
  );
}

export default function AggregateLockView() {
  const { aggregateLock, loading } = useAggregateLockData();
  const { complianceSummary } = useComplianceData();

  if (loading) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!aggregateLock || aggregateLock.vaultCount === 0) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="py-4">
          <p className="text-secondary text-sm font-sans">No lock data available.</p>
        </div>
      </div>
    );
  }

  const a = aggregateLock;
  const displayTier = complianceSummary?.lockTier ?? a.effectiveTier;
  const aggPct = (a.aggregatePercentage * 100).toFixed(1);

  return (
    <div className="px-4 pb-4 pt-2">
      <div className="flex justify-end mb-2">
        <span className="text-xs font-mono text-accent">
          {TIER_LABELS[displayTier] ?? `Tier ${displayTier}`}
        </span>
      </div>
      <div className="mb-4">
        <div className="flex justify-between text-xs font-sans mb-1">
          <span className="text-muted">Aggregate lock: {aggPct}%</span>
          <span className="text-muted">
            {a.vaultCount}
            {' '}
            vault
            {a.vaultCount !== 1 ? 's' : ''}
          </span>
        </div>
        <div className="h-1.5 bg-border rounded-full overflow-hidden">
          <div
            className="h-full bg-accent rounded-full transition-all duration-500"
            style={{ width: `${Math.min(parseFloat(aggPct), 100)}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <Metric label="Total Locked" value={`${a.totalLocked.toLocaleString(undefined, { maximumFractionDigits: 2 })} CC`} />
        <Metric label="Total Earnings" value={`${a.totalEarnings.toLocaleString(undefined, { maximumFractionDigits: 2 })} CC`} />
      </div>

      {a.sources.length > 0 && (
        <div className="border-t border-border pt-3">
          <div className="text-muted text-xs font-sans mb-2">Lock Sources</div>
          {a.sources.map((src, i) => (
            <div key={src.vaultId || i} className="flex justify-between items-baseline py-1">
              <span className="text-secondary text-xs font-mono">
                {src.vaultId ? `${src.vaultId.slice(0, 8)}...` : `Source ${i + 1}`}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-foreground text-xs font-mono">
                  {src.lockedCC.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  {' '}
                  CC
                </span>
                <span className="text-muted text-xs font-mono">
                  {src.source}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
