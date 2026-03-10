import { useMemo } from 'react';
import { useHelixData } from '../context/HelixDataContext';

export function useVestingData() {
  const { vestingSchedules, loading } = useHelixData();

  const vestingEntries = useMemo(() => {
    if (loading) return [];

    return vestingSchedules.map((v) => {
      const p = v.payload;
      const total = parseFloat(p.totalAmount ?? 0);
      const unlocked = parseFloat(p.cumulativeUnlocked ?? 0);
      const daily = parseFloat(p.dailyUnlockAmount ?? 0);
      const remaining = total - unlocked;
      const daysRemaining = daily > 0 ? Math.ceil(remaining / daily) : 0;

      return {
        contractId: v.contractId,
        vaultId: p.vaultId,
        totalAmount: total,
        cumulativeUnlocked: unlocked,
        dailyUnlockAmount: daily,
        remaining,
        daysRemaining,
        isComplete: p.isComplete === true || p.isComplete === 'true',
        startDate: p.startDate,
      };
    });
  }, [vestingSchedules, loading]);

  const totalVesting = useMemo(
    () => vestingEntries.reduce((sum, v) => sum + v.remaining, 0),
    [vestingEntries]
  );

  const totalUnlocked = useMemo(
    () => vestingEntries.reduce((sum, v) => sum + v.cumulativeUnlocked, 0),
    [vestingEntries]
  );

  return { vestingEntries, totalVesting, totalUnlocked, loading };
}
