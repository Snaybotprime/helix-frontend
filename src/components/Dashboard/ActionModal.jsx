import { useState, useEffect } from 'react';
const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');
import { createVault, queryVaults } from '../../services/damlApiVaultWrappers';
import { useTickerData } from '../../hooks/useTickerData';
import { useRoleDetection } from '../../hooks/useRoleDetection';

const STEP_CREATE_VAULT = 'createVault';
const STEP_CHOOSE_PATH = 'choosePath';

export default function ActionModal({ isOpen, onClose, onSelectPath, collateralAsset: collateralAssetProp }) {
  const { data: tickerData } = useTickerData();
  const { role } = useRoleDetection();
  const collateralAsset = collateralAssetProp ?? (role === 'lender' ? 'USDC' : 'CC');
  const assetPrice = tickerData?.pricesByAsset?.[collateralAsset] ?? (collateralAsset === 'CC' ? tickerData?.ccPrice : null);
  const price = assetPrice != null ? parseFloat(assetPrice) : null;
  const userAssetBalance = tickerData?.balancesByAsset?.[collateralAsset] ?? (collateralAsset === 'CC' ? tickerData?.userCCBalance : 0) ?? 0;

  const [step, setStep] = useState(STEP_CHOOSE_PATH);
  const [vaultCheckDone, setVaultCheckDone] = useState(false);
  const [hasVault, setHasVault] = useState(false);
  const [vaultParamsCid, setVaultParamsCid] = useState(null);
  const [ccAmount, setCcAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const collateralValue = ccAmount && price != null && price > 0
    ? (parseFloat(ccAmount) * price).toString()
    : '';

  useEffect(() => {
    if (!isOpen) return;
    setVaultCheckDone(false);
    setError(null);
    setCcAmount('');

    let cancelled = false;
    (async () => {
      try {
        const [vaults, params] = await Promise.all([
          queryVaults(),
          damlApi.query(TEMPLATES.VaultParameters),
        ]);
        if (cancelled) return;
        const currentParty = damlApi.getCurrentParty();
        const userHasVault = Array.isArray(vaults) && currentParty && vaults.some(
          (v) => v.payload && v.payload.owner === currentParty.identifier
        );
        setHasVault(userHasVault);
        setVaultParamsCid(params?.[0]?.contractId ?? null);
        if (!userHasVault) {
          setStep(STEP_CREATE_VAULT);
        } else {
          setStep(STEP_CHOOSE_PATH);
        }
      } catch (err) {
        if (!cancelled) setError(err?.message ?? 'Failed to load');
      } finally {
        if (!cancelled) setVaultCheckDone(true);
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && step === STEP_CREATE_VAULT && vaultCheckDone && ccAmount === '' && userAssetBalance > 0) {
      setCcAmount(String(userAssetBalance));
    }
  }, [isOpen, step, vaultCheckDone, ccAmount, userAssetBalance]);

  const handleCreateVault = async () => {
    if (!ccAmount || parseFloat(ccAmount) <= 0 || loading || !vaultParamsCid) return;
    const value = collateralValue || ccAmount;
    if (!value || parseFloat(value) <= 0) return;
    if (price == null || price <= 0) {
      setError(`${collateralAsset} price not available. Please wait and try again.`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const party = damlApi.getCurrentParty();
      if (!party) throw new Error('Current party not found');
      await createVault(vaultParamsCid, {
        user: party.identifier,
        vaultId: `vault-${Date.now()}`,
        collateralAsset,
        collateralAmount: ccAmount,
        collateralValue: value,
        initialBorrowAmount: '0',
      });
      setStep(STEP_CHOOSE_PATH);
    } catch (err) {
      setError(err?.message ?? 'Failed to create vault');
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (path) => {
    onSelectPath?.(path);
    onClose?.();
  };

  if (!isOpen) return null;

  if (!vaultCheckDone) {
    return (
      <div
        className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
        onClick={onClose}
      >
        <div
          className="bg-panel border border-border min-w-[520px] p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="text-secondary text-sm font-sans">Loading...</div>
        </div>
      </div>
    );
  }

  if (step === STEP_CREATE_VAULT) {
    return (
      <div
        className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
        onClick={onClose}
      >
        <div
          className="bg-panel border border-border min-w-[520px] p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between mb-5">
            <h2 className="text-accent text-base font-sans">Create Vault</h2>
            <button
              type="button"
              onClick={onClose}
              className="text-secondary hover:text-foreground text-xl font-sans leading-none"
              aria-label="Close"
            >
              ×
            </button>
          </div>
          <p className="text-secondary text-sm font-sans mb-4">
            Deposit {collateralAsset} as collateral to open a position.
          </p>
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-secondary text-xs font-sans mb-1.5">Initial {collateralAsset} Collateral</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={ccAmount}
                onChange={(e) => setCcAmount(e.target.value)}
                placeholder="e.g., 1000"
                className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
              />
            </div>
            {price != null && ccAmount && parseFloat(ccAmount) > 0 && (
              <p className="text-muted text-xs font-sans">
                ~${(parseFloat(ccAmount) * price).toLocaleString(undefined, { maximumFractionDigits: 2 })} USD
              </p>
            )}
          </div>
          {error && (
            <p className="mb-4 text-danger text-sm font-sans">{error}</p>
          )}
          <button
            type="button"
            onClick={handleCreateVault}
            disabled={loading || !ccAmount || parseFloat(ccAmount) <= 0 || price == null || !vaultParamsCid}
            className="w-full py-2 px-4 bg-accent text-canvas font-mono text-sm hover:opacity-90 transition-opacity rounded disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creating vault...' : 'Create Vault'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-panel border border-border min-w-[520px] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-5">
          <h2 className="text-accent text-base font-sans">Choose Your Path</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-secondary hover:text-foreground text-xl font-sans leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="border border-border bg-panel-hover p-4 flex flex-col">
            <h3 className="text-accent text-sm font-sans mb-2">Collateralize CC</h3>
            <p className="text-secondary text-sm font-sans flex-1">
              Deposit Canton Coin as collateral and borrow USDC against it. Earn yield while
              preserving your governance rights.
            </p>
            <button
              type="button"
              onClick={() => handleSelect('borrower')}
              className="mt-4 px-4 py-2 bg-accent text-canvas font-mono text-sm hover:opacity-90 transition-opacity"
            >
              Open Position
            </button>
          </div>

          <div className="border border-border bg-panel-hover p-4 flex flex-col">
            <h3 className="text-accent text-sm font-sans mb-2">Fund Loans</h3>
            <p className="text-secondary text-sm font-sans flex-1">
              Deposit USDC to fund open loan requests. Earn fixed yield on borrower-set terms.
            </p>
            <button
              type="button"
              onClick={() => handleSelect('lender')}
              className="mt-4 px-4 py-2 bg-accent text-canvas font-mono text-sm hover:opacity-90 transition-opacity"
            >
              Browse Requests
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
