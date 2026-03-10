import { useMemo, useCallback } from 'react';
import { useHelixData } from '../context/HelixDataContext';

export function usePCCData() {
  const { pccTokens, complianceVaults, loading } = useHelixData();

  const pccSummary = useMemo(() => {
    if (loading) return null;

    const totalMinted = pccTokens.reduce(
      (sum, t) => sum + parseFloat(t.payload?.amount ?? 0),
      0
    );
    const totalPledged = pccTokens
      .filter(
        (t) => t.payload?.pledgedToLending === true || t.payload?.pledgedToLending === 'true'
      )
      .reduce((sum, t) => sum + parseFloat(t.payload?.amount ?? 0), 0);

    // Eligible = total locked CC across compliance vaults minus already minted
    const totalLockedCC = complianceVaults.reduce(
      (sum, v) => sum + parseFloat(v.payload?.lockedCC ?? 0),
      0
    );
    const totalAlreadyMinted = complianceVaults.reduce(
      (sum, v) => sum + parseFloat(v.payload?.pccMinted ?? 0),
      0
    );
    const eligibleToMint = Math.max(0, totalLockedCC - totalAlreadyMinted);

    return {
      totalMinted,
      totalPledged,
      totalFree: totalMinted - totalPledged,
      eligibleToMint,
      tokens: pccTokens.map((t) => ({
        contractId: t.contractId,
        tokenId: t.payload?.tokenId,
        amount: parseFloat(t.payload?.amount ?? 0),
        pledged: t.payload?.pledgedToLending === true || t.payload?.pledgedToLending === 'true',
        underlyingVaultId: t.payload?.underlyingVaultId,
      })),
    };
  }, [pccTokens, complianceVaults, loading]);

  const getExistingTokenCid = useCallback((vaultId) => {
    if (!pccTokens || pccTokens.length === 0) return null;
    const match = pccTokens.find(t => t.payload?.underlyingVaultId === vaultId);
    return match ? match.contractId : null;
  }, [pccTokens]);

  return { pccSummary, loading, getExistingTokenCid, tokens: pccSummary?.tokens || [] };
}
