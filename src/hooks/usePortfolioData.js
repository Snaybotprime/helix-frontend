import { useMemo } from 'react';
import { useHelixData } from '../context/HelixDataContext';
import { getAccruedDebt, calculateHealthFactor } from '../utils/helixMath';

const DEMO_POSITIONS = [];

function getStatus(ratio, minRatio) {
  if (ratio >= minRatio * 1.5) return 'Healthy';
  if (ratio >= minRatio * 1.1) return 'Warning';
  return 'Danger';
}

export function usePortfolioData() {
  const { vaults, vaultParameters, loading, error } = useHelixData();

  const positions = useMemo(() => {
    const borrowRate = vaultParameters?.payload?.fixedBorrowRate != null
      ? parseFloat(vaultParameters.payload.fixedBorrowRate)
      : null;

    const rows = vaults.map((vault) => {
      const collateralValue = parseFloat(vault.payload.collateralValue) || 0;
      const collateralAmount = parseFloat(vault.payload.collateralAmount) || 0;
      const principal = parseFloat(vault.payload.debtAmount ?? 0);
      const rate = parseFloat(vault.payload.borrowRate ?? 0);
      const lastAccrual = vault.payload.lastAccrualTime
        ? new Date(vault.payload.lastAccrualTime).getTime()
        : Date.now();
      const debt = getAccruedDebt(principal, rate, lastAccrual, Date.now());
      const minRatio = parseFloat(vault.payload.minCollateralizationRatio) || 1.5;
      const ratio = debt > 0 ? collateralValue / debt : Infinity;
      const healthFactor = calculateHealthFactor(collateralValue, debt, minRatio);

      return {
        id: vault.contractId,
        asset: vault.payload.collateralAsset || '—',
        chain: 'Canton',
        collateral: collateralAmount,
        collateralValue,
        debt,
        healthFactor: debt > 0 ? healthFactor : 0,
        yield: borrowRate,
        status: getStatus(ratio, minRatio),
      };
    });

    return [...DEMO_POSITIONS, ...rows];
  }, [vaults, vaultParameters]);

  return { positions, isLoading: loading, error };
}
