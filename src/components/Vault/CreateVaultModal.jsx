import { useState, useEffect } from 'react';
const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');
import { createVault } from '../../services/damlApiVaultWrappers';
import { useTickerData } from '../../hooks/useTickerData';
import { useRoleDetection } from '../../hooks/useRoleDetection';

export default function CreateVaultModal({ isOpen, onClose, onSuccess, paramsContract: paramsContractProp, collateralAsset: collateralAssetProp }) {
  const { data: tickerData } = useTickerData();
  const { role } = useRoleDetection();
  const effectiveAsset = collateralAssetProp ?? (role === 'lender' ? 'USDC' : 'CC');
  const assetPrice = tickerData?.pricesByAsset?.[effectiveAsset] ?? (effectiveAsset === 'CC' ? tickerData?.ccPrice : null);
  const price = assetPrice != null ? parseFloat(assetPrice) : null;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [paramsContractLocal, setParamsContractLocal] = useState(null);
  const [paramsFetchDone, setParamsFetchDone] = useState(false);
  const paramsContract = paramsContractProp ?? paramsContractLocal;

  const [collateralAmount, setCollateralAmount] = useState('');
  const [collateralValue, setCollateralValue] = useState('');
  const [borrowAmount, setBorrowAmount] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (paramsContractProp != null) {
      setParamsFetchDone(true);
      return;
    }
    fetchParams();
  }, [isOpen, paramsContractProp]);

  useEffect(() => {
    if (collateralAmount && price != null && price > 0) {
      const value = parseFloat(collateralAmount) * price;
      setCollateralValue(value.toString());
    }
  }, [collateralAmount, price]);

  const fetchParams = async () => {
    setParamsFetchDone(false);
    setError(null);
    try {
      const contracts = await damlApi.query(TEMPLATES.VaultParameters);
      if (contracts.length > 0) {
        setParamsContractLocal(contracts[0]);
      }
      setParamsFetchDone(true);
    } catch (err) {
      setError('Failed to load protocol parameters: ' + (err?.message ?? String(err)));
      setParamsFetchDone(true);
    }
  };

  const calculateRatio = () => {
    const value = parseFloat(collateralValue) || 0;
    const borrow = parseFloat(borrowAmount) || 0;
    if (borrow === 0) return Infinity;
    return value / borrow;
  };

  const getMinRatio = () => {
    if (!paramsContract) return 1.5;
    return parseFloat(paramsContract.payload.minCollateralizationRatio);
  };

  const isValidPosition = () => {
    const ratio = calculateRatio();
    const minRatio = getMinRatio();
    return ratio >= minRatio;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const party = damlApi.getCurrentParty();
      if (!party) throw new Error('Not logged in');

      if (!paramsContract) {
        setError('Protocol parameters not loaded yet. Please wait and try again.');
        setLoading(false);
        return;
      }

      const vaultId = `vault-${Date.now()}`;

      await createVault(paramsContract.contractId, {
        user: party.identifier,
        vaultId: vaultId,
        collateralAsset: effectiveAsset,
        collateralAmount: collateralAmount,
        collateralValue: collateralValue,
        initialBorrowAmount: borrowAmount || '0.0',
      });

      // Reset form
      setCollateralAmount('');
      setCollateralValue('');
      setBorrowAmount('');

      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const ratio = calculateRatio();
  const ratioDisplay = ratio === Infinity ? '∞' : (ratio * 100).toFixed(0) + '%';
  const ratioColor = isValidPosition() ? 'text-success' : 'text-danger';

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50" style={{ backgroundColor: '#000000cc' }}>
      <div className="bg-panel border border-border rounded p-5 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-base font-medium text-accent font-sans">Open Position</h2>
          <button
            onClick={onClose}
            className="text-secondary hover:text-foreground text-xl font-sans"
          >
            ×
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger rounded text-danger text-sm font-sans">
            {error}
          </div>
        )}

        {!paramsContract && paramsFetchDone && !paramsContractProp && (
          <div className="mb-4 p-3 bg-warning/10 border border-warning rounded text-warning text-sm font-sans">
            <p className="mb-2">No protocol parameters on the ledger. Ensure the ledger is running and the Setup script has been executed (e.g. <code className="font-mono text-secondary">daml start</code>).</p>
            <button
              type="button"
              onClick={fetchParams}
              className="px-3 py-1.5 bg-panel-hover border border-border rounded hover:border-accent text-accent text-sm font-sans"
            >
              Retry
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Collateral Asset</label>
            <div className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 font-mono text-foreground">
              {effectiveAsset}{price != null ? ` ($${price.toFixed(4)}/token)` : ''}
            </div>
          </div>

          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Collateral Amount ({effectiveAsset})</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={collateralAmount}
              onChange={(e) => setCollateralAmount(e.target.value)}
              placeholder="e.g., 10"
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
              required
            />
          </div>

          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">
              Collateral Value (USD){price != null ? ' (auto-calculated)' : ''}
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={collateralValue}
              onChange={(e) => setCollateralValue(e.target.value)}
              placeholder={price != null ? 'Auto-calculated' : 'Enter USD value'}
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
              required
            />
          </div>

          {/* Borrow Amount */}
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Borrow Amount (USDC)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={borrowAmount}
              onChange={(e) => setBorrowAmount(e.target.value)}
              placeholder="e.g., 10000"
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
            />
          </div>

          {/* Ratio Preview */}
          <div className="bg-panel-hover border border-border rounded p-3">
            <div className="flex justify-between items-center">
              <span className="text-secondary text-xs font-sans">Collateralization Ratio</span>
              <span className={`text-lg font-mono font-medium ${ratioColor}`}>
                {ratioDisplay}
              </span>
            </div>
            <div className="text-xs text-muted font-sans mt-0.5">
              Minimum required: <span className="font-mono text-secondary">{(getMinRatio() * 100).toFixed(0)}%</span>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || !paramsContract || !isValidPosition() || !collateralAmount}
            className={`w-full py-3 rounded font-mono text-sm transition-opacity ${
              loading || !paramsContract || !isValidPosition() || !collateralAmount
                ? 'bg-panel-hover text-muted cursor-not-allowed border border-border'
                : 'bg-accent text-canvas hover:opacity-90'
            }`}
          >
            {loading ? 'Opening Position...' : !paramsContract ? (paramsFetchDone ? 'Parameters not available' : 'Loading parameters...') : 'Open Position'}
          </button>
        </form>
      </div>
    </div>
  );
}
