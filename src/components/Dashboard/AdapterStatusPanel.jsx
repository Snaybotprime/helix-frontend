import { useAdapterData } from '../../hooks/useAdapterData';

function CapBar({ current, cap, label }) {
  if (cap == null || cap === 0) return null;
  const pct = Math.min((current / cap) * 100, 100).toFixed(1);
  const color = parseFloat(pct) > 90 ? 'bg-danger' : parseFloat(pct) > 70 ? 'bg-warning' : 'bg-accent';

  return (
    <div className="mt-2">
      <div className="flex justify-between text-xs font-sans mb-0.5">
        <span className="text-muted">{label}: {pct}%</span>
        <span className="text-muted">Cap: {cap.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
      </div>
      <div className="h-1 bg-border rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function AdapterRow({ adapter }) {
  return (
    <div className="py-3 border-b border-border last:border-b-0">
      <div className="flex justify-between items-baseline mb-1">
        <span className="text-foreground text-sm font-mono">
          {adapter.yieldSource || 'Unknown Source'}
        </span>
        <span className="text-foreground text-sm font-mono">
          {adapter.currentAllocation.toLocaleString(undefined, { maximumFractionDigits: 4 })}
        </span>
      </div>

      <div className="flex gap-4 text-xs mb-1">
        <span className="text-muted font-sans">
          Real Assets: <span className="text-secondary font-mono">{adapter.realAssets.toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
        </span>
        <span className="text-muted font-sans">
          ID: <span className="text-secondary font-mono">{adapter.adapterId ? `${adapter.adapterId.slice(0, 8)}...` : '—'}</span>
        </span>
      </div>

      <CapBar current={adapter.currentAllocation} cap={adapter.absoluteCap} label="Absolute cap" />
      <CapBar current={adapter.currentAllocation} cap={adapter.relativeCap} label="Relative cap" />
    </div>
  );
}

export default function AdapterStatusPanel() {
  const { adapterSummary, loading } = useAdapterData();

  if (loading) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!adapterSummary || adapterSummary.adapters.length === 0) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="py-4">
          <p className="text-secondary text-sm font-sans">No adapters registered.</p>
          <p className="text-muted text-xs font-sans mt-1">Adapters appear when Yield Vaults are deployed with routing strategies.</p>
        </div>
      </div>
    );
  }

  const a = adapterSummary;

  return (
    <div className="px-4 pb-4 pt-2">
      <div className="flex justify-end mb-2">
        <span className="text-xs font-mono text-secondary">
          {a.adapters.length} adapter{a.adapters.length !== 1 ? 's' : ''}
        </span>
      </div>
      {/* Protocol totals */}
      <div className="flex gap-6 mb-3 pb-3 border-b border-border">
        <div>
          <div className="text-muted text-xs font-sans">Total Allocation</div>
          <div className="text-foreground text-sm font-mono">
            {a.totalAllocation.toLocaleString(undefined, { maximumFractionDigits: 4 })}
          </div>
        </div>
        <div>
          <div className="text-muted text-xs font-sans">Total Real Assets</div>
          <div className="text-foreground text-sm font-mono">
            {a.totalRealAssets.toLocaleString(undefined, { maximumFractionDigits: 4 })}
          </div>
        </div>
      </div>

      {/* Per-adapter rows */}
      {a.adapters.map((adapter) => (
        <AdapterRow key={adapter.contractId} adapter={adapter} />
      ))}
    </div>
  );
}
