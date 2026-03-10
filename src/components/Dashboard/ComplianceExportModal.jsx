import { useState, useCallback } from 'react';

function SnapshotRow({ label, value }) {
  return (
    <div className="flex justify-between items-baseline py-2 border-b border-border last:border-b-0">
      <span className="text-secondary text-sm font-sans">{label}</span>
      <span className="text-foreground text-sm font-mono">{value}</span>
    </div>
  );
}

function buildSnapshot(complianceSummary, aggregateLock) {
  return {
    version: 'helix-v2-phase1',
    generatedAt: new Date().toISOString(),
    svPartyId: complianceSummary?.svPartyId,
    lockTier: complianceSummary?.lockTier,
    lockPercentage: complianceSummary?.lockPercentage,
    lockedCC: complianceSummary?.lockedCC,
    lifetimeEarnings: complianceSummary?.lifetimeEarnings,
    pccOutstanding: complianceSummary?.pccMinted,
    weightMultiplier: complianceSummary?.weightMultiplier,
    vestingSchedules: complianceSummary?.vestingCount,
    aggregate: aggregateLock
      ? {
          totalLocked: aggregateLock.totalLocked,
          totalEarnings: aggregateLock.totalEarnings,
          aggregatePercentage: aggregateLock.aggregatePercentage,
          effectiveTier: aggregateLock.effectiveTier,
          vaultCount: aggregateLock.vaultCount,
          sources: aggregateLock.sources,
        }
      : null,
  };
}

function formatNum(value) {
  if (value == null || Number.isNaN(value)) return '—';
  return typeof value === 'number'
    ? value.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : String(value);
}

export default function ComplianceExportModal({ complianceSummary, aggregateLock, onClose }) {
  const [copied, setCopied] = useState(false);

  const snapshot = buildSnapshot(complianceSummary, aggregateLock);
  const generatedAt = new Date().toISOString();
  const displayDate = new Date().toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const handleDownloadJson = useCallback(() => {
    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const prefix = (complianceSummary?.svPartyId || 'export').replace(/[^a-zA-Z0-9-_]/g, '').slice(0, 12);
    const date = new Date().toISOString().slice(0, 10);
    const filename = `helix-compliance-${prefix}-${date}.json`;
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, [snapshot, complianceSummary?.svPartyId]);

  const handleCopy = useCallback(async () => {
    const json = JSON.stringify(snapshot, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  }, [snapshot]);

  const lockPct = complianceSummary?.lockPercentage != null
    ? (complianceSummary.lockPercentage * 100).toFixed(1)
    : '—';
  const weightMult = complianceSummary?.weightMultiplier != null
    ? `${Number(complianceSummary.weightMultiplier).toFixed(1)}×`
    : '—';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" aria-modal="true" role="dialog">
      <div
        className="absolute inset-0 bg-canvas/80 backdrop-blur-sm"
        onClick={onClose}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        role="button"
        tabIndex={0}
        aria-label="Close modal"
      />
      <div className="relative bg-panel border border-border rounded-lg max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 bg-panel border-b border-border px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-sans font-semibold text-foreground">Compliance Export</h2>
            <p className="text-secondary text-sm font-sans mt-0.5">
              CIP-0105 compliance snapshot for Canton Foundation submission
            </p>
            <p className="text-muted text-xs font-mono mt-2">Generated: {displayDate}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-foreground transition-colors p-1"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6">
          <div className="bg-canvas border border-border rounded p-4 mb-6">
            <div className="text-accent text-xs font-mono tracking-widest mb-3">COMPLIANCE SNAPSHOT</div>
            <SnapshotRow label="SV PartyId" value={complianceSummary?.svPartyId ?? '—'} />
            <SnapshotRow label="Lock Tier" value={complianceSummary?.lockTier != null ? `Tier ${complianceSummary.lockTier}` : '—'} />
            <SnapshotRow label="Lock Percentage" value={lockPct === '—' ? '—' : `${lockPct}%`} />
            <SnapshotRow label="Locked CC" value={formatNum(complianceSummary?.lockedCC)} />
            <SnapshotRow label="Lifetime Earnings" value={formatNum(complianceSummary?.lifetimeEarnings)} />
            <SnapshotRow label="pCC Outstanding" value={formatNum(complianceSummary?.pccMinted)} />
            <SnapshotRow label="Weight Multiplier" value={weightMult} />
            <SnapshotRow
              label="Vesting Schedules"
              value={complianceSummary?.vestingCount != null ? `${complianceSummary.vestingCount} active` : '—'}
            />
            {aggregateLock && (
              <>
                <SnapshotRow
                  label="Aggregate Lock %"
                  value={`${(aggregateLock.aggregatePercentage * 100).toFixed(1)}%`}
                />
                <SnapshotRow label="Effective Tier" value={`Tier ${aggregateLock.effectiveTier}`} />
                <SnapshotRow label="Vault Count" value={String(aggregateLock.vaultCount)} />
                {aggregateLock.sources?.length > 0 && (
                  <div className="py-2 border-b border-border last:border-b-0">
                    <span className="text-secondary text-sm font-sans">Sources</span>
                    <ul className="mt-2 space-y-1">
                      {aggregateLock.sources.map((src, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm font-mono text-foreground">
                          <span>{src.vaultId ?? '—'}</span>
                          <span
                            className={`text-xs px-1.5 py-0.5 rounded ${
                              src.source === 'helix'
                                ? 'bg-accent/20 text-accent'
                                : src.source === 'external-verified'
                                ? 'bg-panel-hover text-secondary'
                                : 'bg-border text-muted'
                            }`}
                          >
                            {src.source}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
            <SnapshotRow label="Report Timestamp" value={generatedAt} />
            <SnapshotRow label="Report Version" value="helix-v2-phase1" />
          </div>

          <div className="border-t border-border pt-4 mt-4">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="flex-1 py-3 px-6 rounded-lg font-mono text-sm bg-accent text-canvas hover:opacity-90 transition-opacity"
              >
                Download JSON
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 py-3 px-6 rounded-lg font-mono text-sm bg-panel-hover text-foreground border border-border hover:border-secondary transition-colors"
              >
                {copied ? 'Copied ✓' : 'Copy to Clipboard'}
              </button>
            </div>
            <p className="text-muted text-xs font-sans mt-4">
              This snapshot reflects current ledger state. Submit to the Canton Foundation for weekly weight recalculation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
