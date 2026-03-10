import { useProtocolData } from '../../hooks/useProtocolData';

function truncateOwner(owner) {
  if (!owner) return '-';
  return owner.length > 12 ? `${owner.slice(0, 12)}...` : owner;
}

function formatTier(lockTier) {
  return lockTier > 0 ? `Tier ${lockTier}` : 'None';
}

function formatPercentage(lockPercentage, lifetimeEarnings) {
  if (lifetimeEarnings <= 0) return '-';
  return `${(lockPercentage * 100).toFixed(1)}%`;
}

function formatAmount(value) {
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatWeight(value) {
  return `${value.toFixed(1)}x`;
}

function getStatusLabel(complianceState) {
  if (complianceState === 'GracePeriod') return 'Grace Period';
  if (complianceState === 'WeightRemoved') return 'Weight Removed';
  if (complianceState === 'Compliant') return 'Compliant';
  return 'Unknown';
}

function getStatusTone(complianceState) {
  if (complianceState === 'Compliant') return 'text-success';
  if (complianceState === 'GracePeriod') return 'text-warning';
  if (complianceState === 'WeightRemoved') return 'text-danger';
  return 'text-muted';
}

export default function FoundationSyncPanel() {
  const { vaultSummaries, loading } = useProtocolData();

  if (loading) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="text-secondary text-sm font-sans animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!vaultSummaries.length) {
    return (
      <div className="px-4 pb-4 pt-2">
        <div className="py-4">
          <p className="text-secondary text-sm font-sans">No vaults found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 pb-4 pt-2">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">SV Party</th>
              <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Tier</th>
              <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Locked CC</th>
              <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Lock %</th>
              <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">pCC Minted</th>
              <th className="pb-3 pr-4 text-muted text-xs font-sans uppercase tracking-wide">Weight</th>
              <th className="pb-3 text-muted text-xs font-sans uppercase tracking-wide">Status</th>
            </tr>
          </thead>
          <tbody>
            {vaultSummaries.map((vault, index) => (
              <tr key={vault.contractId || `${vault.owner}-${vault.lockTier}-${vault.lockedCC}-${index}`} className="border-b border-border last:border-b-0">
                <td className="py-3 pr-4 text-foreground font-mono">{truncateOwner(vault.owner)}</td>
                <td className="py-3 pr-4 text-secondary font-sans">{formatTier(vault.lockTier)}</td>
                <td className="py-3 pr-4 text-foreground font-mono">{formatAmount(vault.lockedCC)}</td>
                <td className="py-3 pr-4 text-foreground font-mono">{formatPercentage(vault.lockPercentage, vault.lifetimeEarnings)}</td>
                <td className="py-3 pr-4 text-foreground font-mono">{formatAmount(vault.pccMinted)}</td>
                <td className="py-3 pr-4 text-foreground font-mono">{formatWeight(vault.weightMultiplier)}</td>
                <td className={`py-3 font-mono ${getStatusTone(vault.complianceState)}`}>{getStatusLabel(vault.complianceState)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
