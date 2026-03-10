import { useYieldData } from '../../hooks/useYieldData';

function VaultRow({ vault }) {
  return (
    <div className="py-2.5 border-b border-border last:border-b-0">
      <div className="flex justify-between items-baseline mb-1">
        <span className="text-foreground text-sm font-mono">{vault.asset || 'Unknown'}</span>
        <span className="text-foreground text-sm font-mono">
          {vault.depositedAmount.toLocaleString(undefined, { maximumFractionDigits: 6 })}
        </span>
      </div>
      <div className="flex justify-between text-xs">
        <span className="text-muted font-sans">
          Shares: <span className="text-secondary font-mono">{vault.vaultShares.toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
        </span>
        <span className="text-muted font-sans">
          ID: <span className="text-secondary font-mono">{vault.vaultId ? `${vault.vaultId.slice(0, 8)}...` : '—'}</span>
        </span>
      </div>
    </div>
  );
}

export default function YieldOverviewPanel() {
  const { yieldSummary, loading } = useYieldData();

  if (loading) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!yieldSummary || yieldSummary.vaults.length === 0) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="py-4">
          <p className="text-secondary text-sm font-sans">No yield vaults found.</p>
          <p className="text-muted text-xs font-sans mt-1">Deploy a Yield Vault to start earning.</p>
        </div>
      </div>
    );
  }

  const y = yieldSummary;

  return (
    <div className="px-4 pb-4 pt-2">
      <div className="flex justify-end mb-2">
        <span className="text-xs font-mono text-success">
          {y.vaults.length} vault{y.vaults.length !== 1 ? 's' : ''}
        </span>
      </div>
      {/* Totals */}
      <div className="flex gap-6 mb-3 pb-3 border-b border-border">
        <div>
          <div className="text-muted text-xs font-sans">Total Deposited</div>
          <div className="text-foreground text-sm font-mono">
            {y.totalDeposited.toLocaleString(undefined, { maximumFractionDigits: 6 })}
          </div>
        </div>
        <div>
          <div className="text-muted text-xs font-sans">Total Shares</div>
          <div className="text-foreground text-sm font-mono">
            {y.totalShares.toLocaleString(undefined, { maximumFractionDigits: 4 })}
          </div>
        </div>
      </div>

      {/* Per-vault breakdown */}
      {y.vaults.map((vault) => (
        <VaultRow key={vault.contractId} vault={vault} />
      ))}

      {/* Adapter summary if available */}
      {y.adapters.length > 0 && (
        <div className="border-t border-border pt-3 mt-3">
          <div className="text-muted text-xs font-sans mb-2">Active Adapters</div>
          {y.adapters.map((adapter) => (
            <div key={adapter.contractId} className="flex justify-between items-baseline py-1">
              <span className="text-secondary text-xs font-mono">
                {adapter.yieldSource || adapter.adapterId || '—'}
              </span>
              <span className="text-foreground text-xs font-mono">
                {adapter.currentAllocation.toLocaleString(undefined, { maximumFractionDigits: 4 })} allocated
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
