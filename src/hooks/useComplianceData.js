import { useMemo } from 'react';
import { useHelixData } from '../context/HelixDataContext';

export function useComplianceData() {
  const { complianceVaults, cip0105Config, vestingSchedules, loading } = useHelixData();

  const complianceSummary = useMemo(() => {
    if (loading || complianceVaults.length === 0) return null;

    // Use first compliance vault (single-vault MVP). Multi-vault support later.
    const vault = complianceVaults[0];
    const p = vault.payload;

    const tiers = cip0105Config?.payload?.tiers ?? [];
    const currentTierConfig = tiers.find(
      (t) => (Array.isArray(t) ? t[0] : t) === parseInt(p.lockTier, 10)
    );

    return {
      contractId: vault.contractId,
      templateId: vault?.templateId ?? null,
      vaultId: p.vaultId,
      svPartyId: p.svPartyId,
      lockedCC: parseFloat(p.lockedCC ?? 0),
      lockTier: parseInt(p.lockTier ?? 0, 10),
      lockPercentage: parseFloat(p.lockPercentage ?? 0),
      lifetimeEarnings: parseFloat(p.lifetimeEarnings ?? 0),
      pccMinted: parseFloat(p.pccMinted ?? 0),
      unlockedCC: parseFloat(p.unlockedCC ?? 0),
      complianceState: p.complianceState?.constructor ?? 'Unknown',
      pccPledgedToLending: parseFloat(p.pccPledgedToLending ?? 0),
      gracePeriodStart: p.gracePeriodStart ?? null,
      requiredPercentage: currentTierConfig ? parseFloat(Array.isArray(currentTierConfig) ? currentTierConfig[1] : 0) : 0,
      weightMultiplier: parseFloat(p.weightMultiplier ?? 0),
      vestingCount: vestingSchedules.length,
      configCid: cip0105Config?.contractId ?? null,
    };
  }, [complianceVaults, cip0105Config, vestingSchedules, loading]);

  return { complianceSummary, loading };
}
