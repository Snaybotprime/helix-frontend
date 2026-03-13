import { useYieldData } from '../../hooks/useYieldData';

function VaultRow({ vault }) {
  return (
    <div className="flex justify-between items-center py-2 px-3 rounded-xl hover:bg-elevated transition-colors">
      <div>
        <div className="text-foreground text-[13px] font-medium">{vault.asset || 'Unknown'}</div>
        <div className="text-muted text-[10px] font-mono mt-0.5">
          {vault.vaultShares.toLocaleString(undefined, { maximumFractionDigits: 4 })} shares
        </div>
      </div>
      <div className="text-right">
        <div className="text-foreground text-sm font-bold font-mono">
          {vault.depositedAmount.toLocaleString(undefined, { maximumFractionDigits: 6 })}
        </div>
      </div>
    </div>
  );
}

export default function YieldOverviewPanel() {
  const { yieldSummary, loading } = useYieldData();

  if (loading) {
    return (
      <div className="px-4 py-6">
        <div className="space-y-2">
          <div className="h-4 w-24 rounded bg-elevated animate-pulse" />
          <div className="h-12 rounded-xl bg-elevated animate-pulse" />
        </div>
      </div>
    );
  }

  if (!yieldSummary || yieldSummary.vaults.length === 0) {
    return (
      <div className="px-4 py-6 flex flex-col items-center justify-center text-center">
        <div className="w-10 h-10 rounded-full bg-accent-muted flex items-center justify-center mb-3">
          <span className="text-accent text-lg">↗</span>
        </div>
        <p className="text-secondary text-[13px] font-medium mb-1">No Yield Vaults</p>
        <p className="text-muted text-[11px]">Deploy a Yield Vault to start earning</p>
      </div>
    );
  }

  const y = yieldSummary;

  return (
    <div className="px-4 py-3">
      {/* Hero stats */}
      <div className="flex gap-3 mb-4">
        <div className="stat-block flex-1">
          <div className="label-mono text-[9px] mb-1">Total Deposited</div>
          <div className="text-foreground text-[15px] font-bold font-mono">
            {y.totalDeposited.toLocaleString(undefined, { maximumFractionDigits: 4 })}
          </div>
        </div>
        <div className="stat-block flex-1">
          <div className="label-mono text-[9px] mb-1">Vaults</div>
          <div className="text-foreground text-[15px] font-bold font-mono">{y.vaults.length}</div>
        </div>
      </div>

      {/* Vault list */}
      <div className="space-y-0.5 mb-3">
        {y.vaults.map((vault) => (
          <VaultRow key={vault.contractId} vault={vault} />
        ))}
      </div>

      {/* Adapters */}
      {y.adapters.length > 0 && (
        <>
          <div className="divider mb-2" />
          <div className="label-mono text-[9px] mb-2">Active Adapters</div>
          <div className="space-y-1">
            {y.adapters.map((adapter) => (
              <div key={adapter.contractId} className="flex justify-between items-center py-1 px-2 rounded-lg hover:bg-elevated transition-colors">
                <span className="text-secondary text-[11px] font-mono">
                  {adapter.yieldSource || adapter.adapterId || '—'}
                </span>
                <span className="text-foreground text-[11px] font-mono font-medium">
                  {adapter.currentAllocation.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
