import { useMemo } from 'react';
import { useHelixData } from '../context/HelixDataContext';

export function useAdapterData() {
  const { adapterRegistry, yieldAdapters, loading } = useHelixData();

  const adapterSummary = useMemo(() => {
    if (loading) return null;

    const registryPayload = adapterRegistry?.payload;
    const absoluteCaps = registryPayload?.absoluteCaps ?? [];
    const relativeCaps = registryPayload?.relativeCaps ?? [];

    return {
      registryContractId: adapterRegistry?.contractId ?? null,
      adapters: yieldAdapters.map((a) => {
        const id = a.payload?.adapterId;
        const absCap = absoluteCaps.find((c) => (Array.isArray(c) ? c[0] : null) === id);
        const relCap = relativeCaps.find((c) => (Array.isArray(c) ? c[0] : null) === id);

        return {
          contractId: a.contractId,
          adapterId: id,
          yieldSource: a.payload?.yieldSource,
          currentAllocation: parseFloat(a.payload?.currentAllocation ?? 0),
          realAssets: parseFloat(a.payload?.realAssets ?? 0),
          lastReport: a.payload?.lastReport,
          absoluteCap: absCap ? parseFloat(Array.isArray(absCap) ? absCap[1] : 0) : null,
          relativeCap: relCap ? parseFloat(Array.isArray(relCap) ? relCap[1] : 0) : null,
        };
      }),
      totalAllocation: yieldAdapters.reduce(
        (sum, a) => sum + parseFloat(a.payload?.currentAllocation ?? 0),
        0
      ),
      totalRealAssets: yieldAdapters.reduce(
        (sum, a) => sum + parseFloat(a.payload?.realAssets ?? 0),
        0
      ),
    };
  }, [adapterRegistry, yieldAdapters, loading]);

  return { adapterSummary, loading };
}
