import { useMemo } from 'react';
import { useHelixData } from '../context/HelixDataContext';

const EMPTY_PROTOCOL_DATA = {
  totalVaults: 0,
  totalLockedCC: 0,
  totalUnlockedCC: 0,
  totalPCCMinted: 0,
  totalLifetimeEarnings: 0,
  tvl: 0,
  complianceDistribution: {
    compliant: 0,
    gracePeriod: 0,
    weightRemoved: 0,
  },
  tierDistribution: {
    0: 0,
    1: 0,
    2: 0,
    3: 0,
    4: 0,
  },
  vaultSummaries: [],
};

function parseNumber(value) {
  const parsed = parseFloat(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseTier(value) {
  const parsed = parseInt(value ?? 0, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeComplianceState(value) {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return value?.constructor ?? 'Unknown';
}

export function useProtocolData() {
  const { complianceVaults, loading } = useHelixData();

  return useMemo(() => {
    if (loading || !complianceVaults?.length) {
      return { ...EMPTY_PROTOCOL_DATA, loading };
    }

    const complianceDistribution = { ...EMPTY_PROTOCOL_DATA.complianceDistribution };
    const tierDistribution = { ...EMPTY_PROTOCOL_DATA.tierDistribution };

    const vaultSummaries = complianceVaults.map((vault) => {
      const payload = vault?.payload ?? {};
      const complianceState = normalizeComplianceState(payload.complianceState);
      const lockTier = parseTier(payload.lockTier);
      const lockedCC = parseNumber(payload.lockedCC);
      const unlockedCC = parseNumber(payload.unlockedCC);
      const pccMinted = parseNumber(payload.pccMinted);
      const lifetimeEarnings = parseNumber(payload.lifetimeEarnings);
      const weightMultiplier = parseNumber(payload.weightMultiplier);
      const lockPercentage = parseNumber(payload.lockPercentage);

      if (complianceState === 'Compliant') {
        complianceDistribution.compliant += 1;
      } else if (complianceState === 'GracePeriod') {
        complianceDistribution.gracePeriod += 1;
      } else if (complianceState === 'WeightRemoved') {
        complianceDistribution.weightRemoved += 1;
      }

      if (Object.prototype.hasOwnProperty.call(tierDistribution, lockTier)) {
        tierDistribution[lockTier] += 1;
      } else {
        tierDistribution[lockTier] = 1;
      }

      return {
        contractId: vault?.contractId ?? '',
        owner: payload.owner ?? '',
        lockTier,
        lockedCC,
        unlockedCC,
        pccMinted,
        complianceState,
        weightMultiplier,
        lifetimeEarnings,
        lockPercentage,
      };
    }).sort((left, right) => right.lockedCC - left.lockedCC);

    const totalLockedCC = vaultSummaries.reduce((sum, vault) => sum + vault.lockedCC, 0);
    const totalUnlockedCC = vaultSummaries.reduce((sum, vault) => sum + vault.unlockedCC, 0);
    const totalPCCMinted = vaultSummaries.reduce((sum, vault) => sum + vault.pccMinted, 0);
    const totalLifetimeEarnings = vaultSummaries.reduce((sum, vault) => sum + vault.lifetimeEarnings, 0);

    return {
      totalVaults: complianceVaults.length,
      totalLockedCC,
      totalUnlockedCC,
      totalPCCMinted,
      totalLifetimeEarnings,
      tvl: totalLockedCC + totalUnlockedCC,
      complianceDistribution,
      tierDistribution,
      vaultSummaries,
      loading,
    };
  }, [complianceVaults, loading]);
}
