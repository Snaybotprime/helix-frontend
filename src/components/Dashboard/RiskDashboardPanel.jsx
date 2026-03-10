import { useRiskData } from '../../hooks/useRiskData';

function formatAmount(value, maximumFractionDigits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0.00';
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits });
}

function truncateParty(party) {
  if (!party || typeof party !== 'string') return '—';
  if (party.length <= 12) return party;
  return `${party.slice(0, 12)}...`;
}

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

export default function RiskDashboardPanel() {
  const {
    protocolHealth,
    totalCollateral,
    totalDebt,
    insuranceFund,
    insuranceFundHealthy,
    loansAtRisk,
    totalPccAtRisk,
    activeRedirections,
    totalRedirectedAmount,
    vaultRisks,
    riskDistribution,
    isLoading,
    error,
  } = useRiskData();

  if (isLoading) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-4 pb-4 pt-2">
        <p className="text-secondary text-sm font-sans text-danger">{error}</p>
      </div>
    );
  }

  const fund = insuranceFund || {};
  const fundBalance = fund.fundBalance ?? 0;
  const coverageRatio = fund.coverageRatio;
  const hasFundData = fundBalance > 0 || (fund.totalCoverage != null && fund.totalCoverage > 0);

  const sortedLoansAtRisk = [...(loansAtRisk || [])].sort((a, b) => {
    const da = a.daysUntilDefault ?? 9999;
    const db = b.daysUntilDefault ?? 9999;
    return da - db;
  });

  const healthDisplay = protocolHealth != null ? `${protocolHealth.toFixed(0)}%` : 'N/A';
  const healthTone = protocolHealth == null ? 'text-secondary' : getRiskColor(protocolHealth);

  return (
    <div className="px-4 pb-4 pt-2">
      {/* 1. System Risk Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard label="Protocol Health" value={<span className={healthTone}>{healthDisplay}</span>} />
        <StatCard label="Total Collateral" value={formatAmount(totalCollateral)} />
        <StatCard label="Total Debt" value={formatAmount(totalDebt)} />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <StatusBadge label="Safe" value={riskDistribution?.safe ?? 0} tone="text-success" />
        <StatusBadge label="Moderate" value={riskDistribution?.moderate ?? 0} tone="text-warning" />
        <StatusBadge label="At Risk" value={riskDistribution?.atRisk ?? 0} tone="text-danger" />
      </div>

      {/* 2. Insurance Fund Status */}
      <div className="mt-4 pt-4 border-t border-border">
        <div className="text-muted text-xs font-sans uppercase tracking-wider mb-2">System insurance fund</div>
        {!hasFundData ? (
          <p className="text-secondary text-xs font-sans">No insurance fund data.</p>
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

      {/* 3. Loans Approaching Default */}
      <div className="mt-4 pt-4 border-t border-border">
        <div className="text-muted text-xs font-sans uppercase tracking-wider mb-2">Loans approaching default</div>
        {!sortedLoansAtRisk.length ? (
          <p className="text-secondary text-xs font-sans">No loans at risk.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Borrower</th>
                  <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Loan amount</th>
                  <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Days to default</th>
                  <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">pCC pledged</th>
                  <th className="pb-3 text-muted text-xs font-sans uppercase tracking-wide">Status</th>
                </tr>
              </thead>
              <tbody>
                {sortedLoansAtRisk.map((loan) => (
                  <tr key={loan.contractId} className="border-b border-border last:border-b-0">
                    <td className="py-3 pr-4 text-foreground font-mono" title={loan.borrower}>{truncateParty(loan.borrower)}</td>
                    <td className="py-3 pr-4 text-foreground font-mono">{formatAmount(loan.loanAmount)}</td>
                    <td className="py-3 pr-4 text-foreground font-mono">{loan.daysUntilDefault != null ? loan.daysUntilDefault : '—'}</td>
                    <td className="py-3 pr-4 text-foreground font-mono">{formatAmount(loan.pccPledged)}</td>
                    <td className={`py-3 font-mono ${(loan.daysUntilDefault ?? 999) < 14 ? 'text-warning' : 'text-foreground'}`}>
                      {loan.loanStatus ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-between text-xs pt-2">
              <span className="text-muted">Total pCC at risk</span>
              <span className="font-mono text-warning">{formatAmount(totalPccAtRisk)}</span>
            </div>
          </div>
        )}
      </div>

      {/* 4. Active Liquidation Queue */}
      <div className="mt-4 pt-4 border-t border-border">
        <div className="text-muted text-xs font-sans uppercase tracking-wider mb-2">Active liquidation queue</div>
        {!activeRedirections || activeRedirections.length === 0 ? (
          <p className="text-secondary text-xs font-sans">No active redirections.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left">
                    <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Redirect to</th>
                    <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Amount</th>
                    <th className="pb-3 text-muted text-xs font-sans uppercase tracking-wide">Loan ref</th>
                  </tr>
                </thead>
                <tbody>
                  {activeRedirections.map((r, i) => (
                    <tr key={i} className="border-b border-border last:border-b-0">
                      <td className="py-3 pr-4 text-foreground font-mono" title={r.redirectTo}>{truncateParty(r.redirectTo)}</td>
                      <td className="py-3 pr-4 text-foreground font-mono">{formatAmount(r.amount)}</td>
                      <td className="py-3 text-muted text-xs font-mono">{r.loanRef || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between text-xs pt-2">
              <span className="text-muted">Total redirected</span>
              <span className="font-mono text-foreground">{formatAmount(totalRedirectedAmount)}</span>
            </div>
          </>
        )}
      </div>

      {/* 5. Vault Risk Distribution */}
      <div className="mt-4 pt-4 border-t border-border">
        <div className="text-muted text-xs font-sans uppercase tracking-wider mb-2">Vault risk distribution</div>
        {!vaultRisks || vaultRisks.length === 0 ? (
          <p className="text-secondary text-xs font-sans">No vault data.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Owner</th>
                  <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Asset</th>
                  <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Collateral ratio</th>
                  <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Health factor</th>
                  <th className="pb-3 text-muted text-xs font-sans uppercase tracking-wide">Risk level</th>
                </tr>
              </thead>
              <tbody>
                {vaultRisks.map((v) => (
                  <tr key={v.id} className="border-b border-border last:border-b-0">
                    <td className="py-3 pr-4 text-foreground font-mono" title={v.owner}>{truncateParty(v.owner)}</td>
                    <td className="py-3 pr-4 text-secondary font-sans">{v.asset}</td>
                    <td className="py-3 pr-4 text-foreground font-mono">{typeof v.collateralRatio === 'number' ? `${v.collateralRatio.toFixed(0)}%` : '—'}</td>
                    <td className="py-3 pr-4 text-foreground font-mono">{typeof v.healthFactor === 'number' ? v.healthFactor.toFixed(2) : '—'}</td>
                    <td className={`py-3 font-mono ${getRiskColor(v.riskLevel)}`}>{v.riskLevel ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
