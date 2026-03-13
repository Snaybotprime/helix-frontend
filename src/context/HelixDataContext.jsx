import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

const { TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../services/damlApiV2.js')
  : require('../services/damlApi.js');

const POLL_INTERVAL_MS = 10000;

const HelixDataContext = createContext(null);

export function HelixDataProvider({ children, damlApi, party }) {
  // V1.5 state (coexistence)
  const [vaults, setVaults] = useState([]);
  const [vaultParameters, setVaultParameters] = useState(null);

  // V2 state
  const [complianceVaults, setComplianceVaults] = useState([]);
  const [yieldVaults, setYieldVaults] = useState([]);
  const [vestingSchedules, setVestingSchedules] = useState([]);
  const [cip0105Config, setCip0105Config] = useState(null);
  const [pccTokens, setPccTokens] = useState([]);
  const [adapterRegistry, setAdapterRegistry] = useState(null);
  const [yieldAdapters, setYieldAdapters] = useState([]);
  const [v2VaultFactory, setV2VaultFactory] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const cancelledRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (!damlApi) return;
    try {
      // Query V1.5 + V2 in parallel
      const [
        vaultContracts,
        paramsContracts,
        complianceContracts,
        yieldContracts,
        vestingContracts,
        configContracts,
        pccContracts,
        registryContracts,
        adapterContracts,
        factoryContracts,
      ] = await Promise.all([
        // V1.5 (coexistence)
        damlApi.query(TEMPLATES.Vault).catch(() => []),
        damlApi.query(TEMPLATES.VaultParameters).catch(() => []),
        // V2
        damlApi.query(TEMPLATES.ComplianceVault).catch(() => []),
        damlApi.query(TEMPLATES.YieldVault).catch(() => []),
        damlApi.query(TEMPLATES.VestingSchedule).catch(() => []),
        damlApi.query(TEMPLATES.CIP0105Config).catch(() => []),
        damlApi.query(TEMPLATES.PCCToken).catch(() => []),
        damlApi.queryAsBootstrap(TEMPLATES.AdapterRegistry).catch(() => []),
        damlApi.queryAsBootstrap(TEMPLATES.YieldAdapter).catch(() => []),
        damlApi.query(TEMPLATES.V2VaultFactory).catch(() => []),
      ]);

      if (cancelledRef.current) return;

      // Comparable party string (party prop may be { identifier } or string)
      const partyStr = typeof party === 'string' ? party : (party?.identifier ?? '');
      const bp = await damlApi.getBootstrapParty();
      const bpStr = typeof bp === 'string' ? bp : (bp?.identifier ?? '');

      const getPackageIdFromContract = (c) => {
        const tid = c.templateId;
        if (!tid) return null;
        if (typeof tid === 'string') return tid.split(':')[0] || null;
        if (typeof tid === 'object' && tid !== null && 'packageId' in tid) return tid.packageId;
        return null;
      };
      const v2Pkg = (process.env.REACT_APP_HELIX_PACKAGE_ID || '').trim();
      const v2Configs = v2Pkg
        ? configContracts.filter((c) => {
            const pkg = getPackageIdFromContract(c);
            return pkg && pkg.toLowerCase() === v2Pkg.toLowerCase();
          })
        : configContracts;
      const v2Factories = v2Pkg
        ? factoryContracts.filter((c) => {
            const pkg = getPackageIdFromContract(c);
            return pkg && pkg.toLowerCase() === v2Pkg.toLowerCase();
          })
        : factoryContracts;
      const v2ComplianceVaults = v2Pkg
        ? complianceContracts.filter((c) => {
            const pkg = getPackageIdFromContract(c);
            return pkg && pkg.toLowerCase() === v2Pkg.toLowerCase();
          })
        : complianceContracts;

      // V1.5
      setVaults(vaultContracts);
      setVaultParameters(paramsContracts[0] ?? null);

      // V2 — prefer contract whose protocol matches bootstrap party (same party used for exercise actAs); fallback to latest
      setComplianceVaults(v2ComplianceVaults);
      setYieldVaults(yieldContracts);
      setVestingSchedules(vestingContracts);
      const matchingConfig = v2Configs.find((c) => {
        const proto = c.payload?.protocol;
        const protoStr = typeof proto === 'string' ? proto : proto?.identifier;
        return protoStr != null && protoStr === bpStr;
      }) ?? v2Configs[v2Configs.length - 1] ?? null;
      setCip0105Config(matchingConfig);
      const v2PccTokens = v2Pkg
        ? pccContracts.filter((c) => {
            const pkg = getPackageIdFromContract(c);
            return pkg && pkg.toLowerCase() === v2Pkg.toLowerCase();
          })
        : pccContracts;
      setPccTokens(v2PccTokens);
      setAdapterRegistry(registryContracts[0] ?? null);
      setYieldAdapters(adapterContracts);
      const matchingFactory = v2Factories.find((c) => {
        const proto = c.payload?.protocol;
        const protoStr = typeof proto === 'string' ? proto : proto?.identifier;
        return protoStr != null && protoStr === bpStr;
      }) ?? v2Factories[v2Factories.length - 1] ?? null;
      setV2VaultFactory(matchingFactory);

      setLastUpdated(Date.now());
      setError(null);
    } catch (err) {
      if (!cancelledRef.current) {
        // DEV MODE: populate mock data so the dashboard renders without a backend
        console.warn('HelixDataContext: using mock data (no backend)', err?.message);
        setComplianceVaults([{
          contractId: 'mock-cv-1',
          templateId: TEMPLATES.ComplianceVault,
          payload: {
            user: 'dev-user',
            lockedCC: '1000.0',
            lockTier: '2',
            svPartyId: 'mock-sv',
            currentTime: new Date().toISOString(),
            lifetimeEarnings: '50.0',
          },
        }]);
        setPccTokens([{
          contractId: 'mock-pcc-1',
          templateId: TEMPLATES.PCCToken,
          payload: { owner: 'dev-user', amount: '500.0' },
        }]);
        setV2VaultFactory({
          contractId: 'mock-factory-1',
          templateId: TEMPLATES.V2VaultFactory,
          payload: { protocol: 'mock-protocol' },
        });
        setCip0105Config({
          contractId: 'mock-config-1',
          templateId: TEMPLATES.CIP0105Config,
          payload: {
            protocol: 'mock-protocol',
            tiers: [
              { tier: '1', minLock: '100', rewardRate: '0.05' },
              { tier: '2', minLock: '500', rewardRate: '0.10' },
              { tier: '3', minLock: '1000', rewardRate: '0.15' },
            ],
          },
        });
        setError(null);
        setLoading(false);
      }
      return;
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  }, [damlApi, party]);

  useEffect(() => {
    if (party == null) {
      setLoading(true);
      return;
    }
    cancelledRef.current = false;
    fetchData();
    const interval = setInterval(fetchData, POLL_INTERVAL_MS);
    return () => {
      cancelledRef.current = true;
      clearInterval(interval);
    };
  }, [fetchData]);

  const value = {
    // V1.5 (coexistence)
    vaults,
    vaultParameters,
    // V2
    complianceVaults,
    yieldVaults,
    vestingSchedules,
    cip0105Config,
    pccTokens,
    adapterRegistry,
    yieldAdapters,
    v2VaultFactory,
    // Meta
    loading,
    error,
    lastUpdated,
    refreshData: fetchData,
  };

  return (
    <HelixDataContext.Provider value={value}>
      {children}
    </HelixDataContext.Provider>
  );
}

export function useHelixData() {
  const ctx = useContext(HelixDataContext);
  if (ctx == null) {
    throw new Error('useHelixData must be used within a HelixDataProvider');
  }
  return ctx;
}

export { HelixDataContext };
