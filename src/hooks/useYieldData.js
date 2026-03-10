import { useMemo } from 'react';
import { useHelixData } from '../context/HelixDataContext';

export function useYieldData() {
  const { yieldVaults, yieldAdapters, loading } = useHelixData();

  const yieldSummary = useMemo(() => {
    if (loading) return null;

    const totalDeposited = yieldVaults.reduce(
      (sum, v) => sum + parseFloat(v.payload?.depositedAmount ?? 0),
      0
    );
    const totalShares = yieldVaults.reduce(
      (sum, v) => sum + parseFloat(v.payload?.vaultShares ?? 0),
      0
    );

    return {
      totalDeposited,
      totalShares,
      vaults: yieldVaults.map((v) => ({
        contractId: v.contractId,
        vaultId: v.payload?.vaultId,
        asset: v.payload?.asset,
        depositedAmount: parseFloat(v.payload?.depositedAmount ?? 0),
        vaultShares: parseFloat(v.payload?.vaultShares ?? 0),
        allocations: v.payload?.allocations ?? [],
      })),
      adapters: yieldAdapters.map((a) => ({
        contractId: a.contractId,
        adapterId: a.payload?.adapterId,
        yieldSource: a.payload?.yieldSource,
        currentAllocation: parseFloat(a.payload?.currentAllocation ?? 0),
        realAssets: parseFloat(a.payload?.realAssets ?? 0),
      })),
    };
  }, [yieldVaults, yieldAdapters, loading]);

  return { yieldSummary, loading };
}
