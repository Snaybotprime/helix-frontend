import { useMemo } from 'react';
import { useHelixData } from '../../context/HelixDataContext';
import { getAccruedDebt } from '../../utils/helixMath';

export default function InterestStats() {
  const { vaults, loading } = useHelixData();

  const { totalInterest, rateDisplay, totalDebt } = useMemo(() => {
    const now = Date.now();
    let totalInterest = 0;
    let totalDebt = 0;

    vaults.forEach((vault) => {
      const principal = parseFloat(vault.payload.debtAmount || 0);
      const borrowRate = parseFloat(vault.payload.borrowRate || 0);
      const lastAccrual = vault.payload.lastAccrualTime
        ? new Date(vault.payload.lastAccrualTime).getTime()
        : now;
      const accruedDebt = getAccruedDebt(principal, borrowRate, lastAccrual, now);
      totalInterest += accruedDebt - principal;
      totalDebt += accruedDebt;
    });

    const rateFromVault = vaults.length > 0 ? parseFloat(vaults[0].payload.borrowRate ?? '') : NaN;
    const rateDisplay = !Number.isNaN(rateFromVault) && vaults[0]?.payload?.borrowRate != null
      ? (rateFromVault * 100).toFixed(1) + '% APY'
      : '—';

    return { totalInterest, rateDisplay, totalDebt };
  }, [vaults]);

  if (loading) {
    return (
      <div className="text-secondary text-sm font-sans">Loading interest stats...</div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="text-secondary text-xs font-sans mb-0.5">Total Outstanding Debt</div>
          <div className="text-lg font-mono text-foreground">${totalDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
        </div>
        <div>
          <div className="text-secondary text-xs font-sans mb-0.5">Accrued Interest</div>
          <div className="text-lg font-mono text-success">+${totalInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
        </div>
      </div>
      <p className="text-muted text-xs mt-2 font-sans">
        Interest accrues continuously at <span className="font-mono text-secondary">{rateDisplay}</span> and is compounded on each vault operation
      </p>
    </>
  );
}
