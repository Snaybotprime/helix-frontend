import { useMemo } from 'react';
const { damlApi } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../services/damlApiV2.js')
  : require('../services/damlApi.js');
import { useHelixData } from '../context/HelixDataContext';
import { getAccruedDebt } from '../utils/helixMath';
import { ASSETS, DEFAULT_CC_PRICE } from '../utils/assetConstants';

export function useTickerData() {
  const { vaults, vaultParameters, loading, error } = useHelixData();

  const data = useMemo(() => {
    const now = Date.now();
    let tvl = 0;
    let totalDebt = 0;

    vaults.forEach((vault) => {
      const collateralValue = parseFloat(vault.payload.collateralValue) || 0;
      tvl += collateralValue;

      const principal = parseFloat(vault.payload.debtAmount ?? 0);
      const borrowRate = parseFloat(vault.payload.borrowRate ?? 0);
      const lastAccrual = vault.payload.lastAccrualTime
        ? new Date(vault.payload.lastAccrualTime).getTime()
        : now;
      totalDebt += getAccruedDebt(principal, borrowRate, lastAccrual, now);
    });

    const accruedInterest = totalDebt - vaults.reduce((sum, v) => sum + parseFloat(v.payload.debtAmount ?? 0), 0);
    const utilization = tvl > 0 ? (totalDebt / tvl) * 100 : 0;

    const borrowRate = vaultParameters?.payload?.fixedBorrowRate != null
      ? parseFloat(vaultParameters.payload.fixedBorrowRate)
      : null;

    const currentParty = damlApi.getCurrentParty();
    const userVaults = vaults.filter((v) => currentParty && v.payload.owner === currentParty.identifier);
    const userCCBalance = userVaults
      .filter((v) => (v.payload.collateralAsset || ASSETS.CC) === ASSETS.CC)
      .reduce((sum, v) => sum + (parseFloat(v.payload.collateralAmount) || 0), 0);
    const userUSDCBalance = userVaults
      .filter((v) => v.payload.collateralAsset === ASSETS.USDC)
      .reduce((sum, v) => sum + (parseFloat(v.payload.collateralAmount) || 0), 0);

    const ccPrice = DEFAULT_CC_PRICE;
    const pccRatio = 0.85;
    const pricesByAsset = { [ASSETS.CC]: ccPrice, [ASSETS.USDC]: 1 };
    const balancesByAsset = { [ASSETS.CC]: userCCBalance, [ASSETS.USDC]: userUSDCBalance };

    return {
      tvl,
      totalDebt,
      accruedInterest,
      utilization,
      borrowRate,
      activeVaults: vaults.length,
      ccPrice,
      pccRatio,
      userCCBalance,
      pricesByAsset,
      balancesByAsset,
    };
  }, [vaults, vaultParameters]);

  return { data, loading, error };
}
