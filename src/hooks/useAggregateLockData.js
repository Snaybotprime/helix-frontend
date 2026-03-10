import { useMemo } from 'react';
import { useHelixData } from '../context/HelixDataContext';

// Aggregates lock data across compliance vaults.
// Phase 1: own vaults only. Multi-wallet aggregation (observer rights) added later.

export function useAggregateLockData() {
  const { complianceVaults, cip0105Config, loading } = useHelixData();

  const aggregateLock = useMemo(() => {
    if (loading) return null;

    const totalLocked = complianceVaults.reduce(
      (sum, v) => sum + parseFloat(v.payload?.lockedCC ?? 0),
      0
    );
    const totalEarnings = complianceVaults.reduce(
      (sum, v) => sum + parseFloat(v.payload?.lifetimeEarnings ?? 0),
      0
    );
    const aggregatePercentage = totalEarnings > 0 ? totalLocked / totalEarnings : 0;

    // Determine effective tier from aggregate percentage
    const tiers = cip0105Config?.payload?.tiers ?? [];
    let effectiveTier = 0;
    for (const tier of tiers) {
      const tierNum = Array.isArray(tier) ? tier[0] : 0;
      const requiredPct = Array.isArray(tier) ? parseFloat(tier[1]) : 1;
      if (aggregatePercentage >= requiredPct) {
        effectiveTier = Math.max(effectiveTier, parseInt(tierNum, 10));
      }
    }

    return {
      totalLocked,
      totalEarnings,
      aggregatePercentage,
      effectiveTier,
      vaultCount: complianceVaults.length,
      // Placeholder for multi-wallet sources
      sources: complianceVaults.map((v) => ({
        vaultId: v.payload?.vaultId,
        lockedCC: parseFloat(v.payload?.lockedCC ?? 0),
        source: 'helix', // 'helix' | 'external-verified' | 'self-reported'
      })),
    };
  }, [complianceVaults, cip0105Config, loading]);

  return { aggregateLock, loading };
}
