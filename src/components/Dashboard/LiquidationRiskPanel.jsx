import { useRiskData } from '../../hooks/useRiskData';

function formatAmount(value, maximumFractionDigits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0.00';
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits });
}

function truncateParty(party) {
  if (!party || typeof party !== 'string') return '—';
  if (party.length <= 16) return party;
  return `${party.slice(0, 8)}...${party.slice(-6)}`;
}

export default function LiquidationRiskPanel() {
  const {
    insuranceFund,
    nearestDefault,
    loansAtRisk,
    totalPccAtRisk,
    activeRedirections,
    totalRedirectedAmount,
    insuranceFundHealthy,
    hasActiveRedirections,
    isLoading,
    error,
  } = useRiskData();

  let panelContent;

  if (isLoading) {
    panelContent = (
      <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
    );
  } else if (error) {
    panelContent = (
      <div className="py-4">
        <p className="text-secondary text-sm font-sans text-danger">{error}</p>
      </div>
    );
  } else {
    const fund = insuranceFund || {};
    const fundBalance = fund.fundBalance ?? 0;
    const coverageRatio = fund.coverageRatio;
    const hasFundData = fundBalance > 0 || (fund.totalCoverage != null && fund.totalCoverage > 0);

    panelContent = (
      <>
        {/* 1. Insurance Fund */}
        <div className="border-b border-border pb-3 mb-3">
          <div className="text-muted text-xs font-sans uppercase tracking-wider mb-2">Insurance Fund</div>
          {!hasFundData ? (
            <p className="text-secondary text-xs font-sans">No insurance fund data</p>
          ) : (
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted">Balance</span>
                <span className="font-mono text-foreground">{formatAmount(fundBalance)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted">Coverage ratio</span>
                <span className="font-mono text-foreground">
                  {coverageRatio != null ? `${(coverageRatio * 100).toFixed(1)}%` : '—'}
                </span>
              </div>
              <div className="flex justify-between text-xs items-center">
                <span className="text-muted">Health</span>
                <span
                  className={`font-mono text-xs ${
                    insuranceFundHealthy ? 'text-success' : coverageRatio != null && coverageRatio < 1 ? 'text-warning' : 'text-danger'
                  }`}
                >
                  {insuranceFundHealthy ? 'Healthy' : coverageRatio != null && coverageRatio < 1 ? 'Below 1x' : '—'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 2. Loan Risk */}
        <div className="border-b border-border pb-3 mb-3">
          <div className="text-muted text-xs font-sans uppercase tracking-wider mb-2">Loan Risk</div>
          {!loansAtRisk || loansAtRisk.length === 0 ? (
            <p className="text-secondary text-xs font-sans">No loans approaching maturity.</p>
          ) : (
            <div className="space-y-2">
              {loansAtRisk.map((loan) => {
                const daysDefault = loan.daysUntilDefault ?? 0;
                const isUrgent = daysDefault < 14;
                return (
                  <div
                    key={loan.contractId}
                    className={`rounded px-2 py-1.5 text-xs font-mono ${isUrgent ? 'bg-warning/10 border border-warning/50' : 'bg-canvas border border-border'}`}
                  >
                    <div className="flex justify-between">
                      <span className="text-foreground">{formatAmount(loan.loanAmount)}</span>
                      <span className="text-muted">{loan.daysUntilMaturity != null ? `${loan.daysUntilMaturity}d to maturity` : '—'}</span>
                    </div>
                    <div className="flex justify-between mt-0.5">
                      <span className="text-muted">{loan.daysUntilDefault != null ? `${loan.daysUntilDefault}d to default` : '—'}</span>
                      <span className="text-foreground">{formatAmount(loan.pccPledged)} pCC</span>
                    </div>
                  </div>
                );
              })}
              <div className="flex justify-between text-xs pt-1">
                <span className="text-muted">Total pCC at risk</span>
                <span className="font-mono text-warning">{formatAmount(totalPccAtRisk)}</span>
              </div>
            </div>
          )}
        </div>

        {/* 3. Vesting Redirections */}
        <div className="border-b border-border pb-3 mb-3">
          <div className="text-muted text-xs font-sans uppercase tracking-wider mb-2">Vesting Redirections</div>
          {!activeRedirections || activeRedirections.length === 0 ? (
            <p className="text-secondary text-xs font-sans">No active redirections.</p>
          ) : (
            <div className="space-y-2">
              {activeRedirections.map((r, i) => (
                <div key={i} className="text-xs bg-canvas rounded px-2 py-1.5 border border-border">
                  <div className="flex justify-between">
                    <span className="font-mono text-foreground" title={r.redirectTo}>{truncateParty(r.redirectTo)}</span>
                    <span className="font-mono text-foreground">{formatAmount(r.amount)}</span>
                  </div>
                  {r.loanRef ? <div className="text-muted text-[10px] mt-0.5">{r.loanRef}</div> : null}
                </div>
              ))}
              <div className="flex justify-between text-xs pt-1">
                <span className="text-muted">Total redirected</span>
                <span className="font-mono text-foreground">{formatAmount(totalRedirectedAmount)}</span>
              </div>
            </div>
          )}
        </div>

        {/* 4. Cascade Status */}
        <div>
          <div className="text-muted text-xs font-sans uppercase tracking-wider mb-2">Cascade Status</div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs items-center">
              <span className="text-muted">Insurance Fund</span>
              <span className={insuranceFundHealthy ? 'text-success' : 'text-warning'}>
                {insuranceFundHealthy ? 'OK' : 'Check'}
              </span>
            </div>
            <div className="flex justify-between text-xs items-center">
              <span className="text-muted">Stream Redirection</span>
              <span className={hasActiveRedirections ? 'text-warning' : 'text-success'}>
                {hasActiveRedirections ? 'Active' : 'None'}
              </span>
            </div>
            <div className="flex justify-between text-xs items-center">
              <span className="text-muted">Yield Reserve</span>
              <span className="text-muted">Deferred</span>
            </div>
          </div>
        </div>
      </>
    );
  }

  return <div className="px-4 pb-4 pt-2">{panelContent}</div>;
}
