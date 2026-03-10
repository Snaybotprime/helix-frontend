import { useState } from 'react';
import { updateCollateralValue } from '../../services/damlApiVaultWrappers';

export default function UpdateCollateralValueModal({ isOpen, onClose, onSuccess, vault }) {
  const [newCollateralValue, setNewCollateralValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !vault) return null;

  const currentValue = parseFloat(vault.payload.collateralValue);
  const minRatio = parseFloat(vault.payload.minCollateralizationRatio);
  const principal = parseFloat(vault.payload.debtAmount ?? 0);
  const rate = parseFloat(vault.payload.borrowRate ?? 0);
  const lastAccrual = vault.payload.lastAccrualTime ? new Date(vault.payload.lastAccrualTime).getTime() : Date.now();
  const yearsElapsed = (Date.now() - lastAccrual) / (365.25 * 24 * 60 * 60 * 1000);
  const accruedDebt = principal > 0 ? principal * Math.pow(1 + rate, yearsElapsed) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const val = newCollateralValue.trim();
      if (!val || parseFloat(val) < 0) {
        setError('Enter a non-negative value');
        setLoading(false);
        return;
      }
      await updateCollateralValue(vault.contractId, val);
      setNewCollateralValue('');
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const newRatio = newCollateralValue && accruedDebt > 0
    ? parseFloat(newCollateralValue) / accruedDebt
    : null;
  const wouldBeLiquidatable = newRatio !== null && newRatio < minRatio;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: '#000000cc' }}>
      <div className="bg-panel border border-border rounded p-5 w-full max-w-md">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-base font-medium text-accent font-sans">Update Collateral Value</h2>
          <button onClick={onClose} className="text-secondary hover:text-foreground text-xl font-sans">×</button>
        </div>
        <p className="text-secondary text-xs font-sans mb-4">
          Vault <span className="font-mono text-foreground">{vault.payload.vaultId}</span>. Current collateral value: <span className="font-mono">${currentValue.toLocaleString()}</span>. Debt (with interest): <span className="font-mono text-foreground">{vault.payload.debtAsset} {accruedDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>. Min ratio: <span className="font-mono">{(minRatio * 100).toFixed(0)}%</span>.
        </p>
        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger rounded text-danger text-sm font-sans">{error}</div>
        )}
        {wouldBeLiquidatable && (
          <p className="text-warning text-xs font-sans mb-4">New ratio would be <span className="font-mono">{(newRatio * 100).toFixed(0)}%</span> — vault would become liquidatable.</p>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">New collateral value (USD)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={newCollateralValue}
              onChange={(e) => setNewCollateralValue(e.target.value)}
              placeholder={String(currentValue)}
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-border rounded text-muted hover:border-secondary hover:text-secondary font-sans text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !newCollateralValue || parseFloat(newCollateralValue) < 0}
              className="flex-1 py-2 bg-accent text-canvas rounded font-mono text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {loading ? 'Updating...' : 'Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
