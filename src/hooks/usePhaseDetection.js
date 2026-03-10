import { useMemo } from 'react';
import { useHelixData } from '../context/HelixDataContext';

// Phase detection: infers user phase from V2 contract state.
// Phase 3 (liquidity-operator): loan market live + user has pCC or yield position
// Phase 2 (yield-strategist): user has active CC lock at any CIP-0105 tier
// Phase 1 (vault-manager): user has at least one vault
// null: needs onboarding

// loanMarketLive is hardcoded false until Phase 3 milestone.
const LOAN_MARKET_LIVE = false;

export function usePhaseDetection(user) {
  const {
    complianceVaults,
    yieldVaults,
    pccTokens,
    loading,
    error,
    v2VaultFactory,
  } = useHelixData();

  const phase = useMemo(() => {
    if (loading) return null;

    // Protocol/operator check — must come first
    if (user?.identifier && v2VaultFactory?.payload?.protocol) {
      if (user.identifier === v2VaultFactory.payload.protocol) {
        return 'protocol';
      }
    }

    // Phase 3: loan market live AND user has pCC or yield position
    if (LOAN_MARKET_LIVE && (pccTokens.length > 0 || yieldVaults.length > 0)) {
      return 'liquidity-operator';
    }

    // Phase 2: user has active CC lock at any CIP-0105 tier
    const hasActiveLock = complianceVaults.some(
      (v) => parseFloat(v.payload?.lockedCC ?? 0) > 0 && parseInt(v.payload?.lockTier ?? 0, 10) > 0
    );
    if (hasActiveLock) {
      return 'yield-strategist';
    }

    // Phase 1: user has at least one vault
    if (complianceVaults.length > 0 || yieldVaults.length > 0) {
      return 'vault-manager';
    }

    // No phase: needs onboarding
    return null;
  }, [complianceVaults, yieldVaults, pccTokens, loading, v2VaultFactory, user]);

  const needsOnboarding = !loading && phase === null;

  return {
    phase,
    needsOnboarding,
    loading,
    error,
  };
}
