import { useState } from 'react';
const { damlApi } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');
import { liquidateVault } from '../../services/damlApiVaultWrappers';

export default function LiquidateModal({ isOpen, onClose, onSuccess, vault }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !vault) return null;

  const principal = parseFloat(vault.payload.debtAmount ?? 0);
  const rate = parseFloat(vault.payload.borrowRate ?? 0);
  const lastAccrual = vault.payload.lastAccrualTime ? new Date(vault.payload.lastAccrualTime).getTime() : Date.now();
  const yearsElapsed = (Date.now() - lastAccrual) / (365.25 * 24 * 60 * 60 * 1000);
  const accruedDebt = principal > 0 ? principal * Math.pow(1 + rate, yearsElapsed) : 0;
  const collateralValue = parseFloat(vault.payload.collateralValue);
  const minRatio = parseFloat(vault.payload.minCollateralizationRatio);
  const ratio = accruedDebt > 0 ? collateralValue / accruedDebt : 0;
  const isLiquidatable = accruedDebt > 0 && ratio < minRatio;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isLiquidatable) return;
    setLoading(true);
    setError(null);
    try {
      const party = damlApi.getCurrentParty();
      if (!party) throw new Error('Not authenticated');
      await liquidateVault(vault.contractId, {
        liquidator: party.identifier
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: '#000000cc' }}>
      <div className="bg-panel border border-border rounded p-5 w-full max-w-md">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-base font-medium text-accent font-sans">Liquidate Vault</h2>
          <button onClick={onClose} className="text-secondary hover:text-foreground text-xl font-sans">×</button>
        </div>
        <p className="text-secondary text-xs font-sans mb-4">
          Vault <span className="font-mono text-foreground">{vault.payload.vaultId}</span>: ratio <span className="font-mono">{(ratio * 100).toFixed(0)}%</span> (min <span className="font-mono">{(minRatio * 100).toFixed(0)}%</span>).
          Debt (with interest): <span className="font-mono text-foreground">{vault.payload.debtAsset} {accruedDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>. Collateral value: <span className="font-mono">${collateralValue.toLocaleString()}</span>.
        </p>
        {!isLiquidatable && (
          <p className="text-warning text-xs font-sans mb-4">This vault is not liquidatable (ratio above minimum).</p>
        )}
        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger rounded text-danger text-sm font-sans">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-border rounded text-muted hover:border-secondary hover:text-secondary font-sans text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !isLiquidatable}
              className="flex-1 py-2 bg-danger text-canvas rounded font-mono text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
            >
              {loading ? 'Liquidating...' : 'Liquidate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
