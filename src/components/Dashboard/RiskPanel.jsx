import { useMemo } from 'react';
import { useRiskData } from '../../hooks/useRiskData';

function getRiskColor(ratioOrLevel) {
  if (typeof ratioOrLevel === 'number') {
    if (ratioOrLevel >= 200) return 'text-success';
    if (ratioOrLevel >= 150) return 'text-warning';
    return 'text-danger';
  }
  if (ratioOrLevel === 'Safe') return 'text-success';
  if (ratioOrLevel === 'Moderate') return 'text-warning';
  return 'text-danger';
}

export default function RiskPanel() {
  const {
    protocolHealth,
    vaultRisks,
    riskDistribution,
    isLoading,
    error,
  } = useRiskData();

  const topRisks = useMemo(() => {
    const allRisks = [...vaultRisks];
    const sorted = [...allRisks].sort((a, b) => a.collateralRatio - b.collateralRatio);
    return sorted.slice(0, 5);
  }, [vaultRisks]);

  if (isLoading) {
    return (
      <div className="text-secondary text-sm font-sans">Loading risk data...</div>
    );
  }

  if (error) {
    return (
      <div className="text-danger text-sm font-sans">Error: {error}</div>
    );
  }

  const healthDisplay = protocolHealth != null
    ? `${protocolHealth.toFixed(0)}%`
    : 'N/A';

  return (
    <div className="space-y-3">
      {/* Protocol Health Summary */}
      <div>
        <div className="text-muted text-xs font-sans mb-0.5">Protocol Health</div>
        <div
          className={`text-xl font-mono font-medium ${
            protocolHealth == null ? 'text-secondary' : getRiskColor(protocolHealth)
          }`}
        >
          {healthDisplay}
        </div>
        <div className="flex items-center gap-1.5 mt-1.5 text-xs font-sans text-secondary flex-wrap">
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            {riskDistribution.safe} Safe
          </span>
          <span className="text-muted">·</span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-warning" />
            {riskDistribution.moderate} Moderate
          </span>
          <span className="text-muted">·</span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-danger" />
            {riskDistribution.atRisk} At Risk
          </span>
        </div>
      </div>

      {/* Top 3 riskiest positions */}
      <div>
        <div className="text-muted text-xs font-sans mb-1">Highest Risk</div>
        {topRisks.length === 0 ? (
          <div className="text-muted text-sm font-sans">No active positions</div>
        ) : (
          <div className="space-y-1">
            <div className="grid grid-cols-[1fr_70px_70px] gap-2 text-xs font-sans text-muted">
              <span>Asset</span>
              <span className="text-right">Ratio</span>
              <span className="text-right">Liq. Dist</span>
            </div>
            {topRisks.map((v) => (
              <div
                key={v.id}
                className={`grid grid-cols-[1fr_70px_70px] gap-2 text-xs font-mono ${getRiskColor(v.collateralRatio)}`}
              >
                <span className="truncate">{v.asset}</span>
                <span className="text-right">{v.collateralRatio.toFixed(0)}%</span>
                <span className="text-right">{v.liquidationDistance.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
