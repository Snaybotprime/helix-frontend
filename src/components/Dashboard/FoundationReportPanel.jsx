import { useState } from 'react';
import ComplianceExportModal from './ComplianceExportModal';
import { useComplianceData } from '../../hooks/useComplianceData';
import { useAggregateLockData } from '../../hooks/useAggregateLockData';

function ReportRow({ label, value }) {
  return (
    <div className="flex justify-between items-baseline py-2 border-b border-border last:border-b-0">
      <span className="text-secondary text-sm font-sans">{label}</span>
      <span className="text-foreground text-sm font-mono">{value}</span>
    </div>
  );
}

export default function FoundationReportPanel() {
  const { complianceSummary, loading: complianceLoading } = useComplianceData();
  const { aggregateLock, loading: aggregateLoading } = useAggregateLockData();
  const [showExport, setShowExport] = useState(false);

  const loading = complianceLoading || aggregateLoading;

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
          <p className="text-secondary text-sm font-sans">No compliance data for reporting.</p>
          <p className="text-muted text-xs font-sans mt-1">Deploy a Compliance Vault to generate Foundation reports.</p>
        </div>
      </div>
    );
  }

  const s = complianceSummary;
  const a = aggregateLock;

  return (
    <>
    <div className="px-4 pb-4 pt-2">
      <div className="flex justify-end mb-2">
        <span className="text-xs font-mono text-muted">CIP-0105</span>
      </div>
      <div className="mb-3 pb-3 border-b border-border">
        <p className="text-muted text-xs font-sans">
          Snapshot data for Canton Foundation compliance. Exported via ExportComplianceSnapshot.
        </p>
      </div>

      <ReportRow label="SV PartyId" value={s.svPartyId || '—'} />
      <ReportRow label="Lock Tier" value={`Tier ${s.lockTier}`} />
      <ReportRow
        label="Lock Percentage"
        value={`${(s.lockPercentage * 100).toFixed(1)}%`}
      />
      <ReportRow
        label="Locked CC"
        value={s.lockedCC.toLocaleString(undefined, { maximumFractionDigits: 2 })}
      />
      <ReportRow
        label="Lifetime Earnings"
        value={s.lifetimeEarnings.toLocaleString(undefined, { maximumFractionDigits: 2 })}
      />
      <ReportRow
        label="pCC Outstanding"
        value={s.pccMinted.toLocaleString(undefined, { maximumFractionDigits: 2 })}
      />
      <ReportRow
        label="Weight Multiplier"
        value={`${s.weightMultiplier.toFixed(1)}×`}
      />
      {a && (
        <>
          <ReportRow
            label="Aggregate Lock %"
            value={`${(a.aggregatePercentage * 100).toFixed(1)}%`}
          />
          <ReportRow
            label="Effective Tier"
            value={`Tier ${s?.lockTier ?? 0}`}
          />
        </>
      )}
      <div className="border-t border-border pt-4 mt-4">
        <button
          type="button"
          onClick={() => setShowExport(true)}
          className="w-full py-3 rounded-lg font-mono font-medium text-sm tracking-wide border border-border text-secondary hover:border-accent hover:text-accent hover:bg-accent/5 transition-all duration-300"
        >
          Export Compliance Report
        </button>
      </div>
    </div>
    {showExport && (
      <ComplianceExportModal
        complianceSummary={s}
        aggregateLock={a}
        onClose={() => setShowExport(false)}
      />
    )}
    </>
  );
}
