import { useState } from 'react';
import { borrowFromVault } from '../../services/damlApiVaultWrappers';

export default function BorrowModal({ isOpen, onClose, onSuccess, vault }) {
  const [amount, setAmount] = useState('');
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
  const maxNewBorrow = collateralValue / minRatio - accruedDebt;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const val = amount.trim();
      if (!val || parseFloat(val) <= 0) {
        setError('Enter a positive amount');
        setLoading(false);
        return;
      }
      await borrowFromVault(vault.contractId, {
        additionalBorrowAmount: parseFloat(val)
      });
      setAmount('');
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
          <h2 className="text-base font-medium text-accent font-sans">Borrow More</h2>
          <button onClick={onClose} className="text-secondary hover:text-foreground text-xl font-sans">×</button>
        </div>
        <p className="text-secondary text-xs font-sans mb-4">
          Current debt (with interest): <span className="font-mono text-foreground">{vault.payload.debtAsset} {accruedDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>. Collateral value: <span className="font-mono text-foreground">${collateralValue.toLocaleString()}</span>. Min ratio: <span className="font-mono">{(minRatio * 100).toFixed(0)}%</span>.
        </p>
        {maxNewBorrow <= 0 && (
          <p className="text-warning text-xs font-sans mb-4">No additional borrow capacity at current collateral value.</p>
        )}
        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger rounded text-danger text-sm font-sans">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Additional borrow ({vault.payload.debtAsset})</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={maxNewBorrow > 0 ? `Max ~${maxNewBorrow.toFixed(0)}` : '0'}
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
            />
            {maxNewBorrow > 0 && (
              <p className="text-muted text-xs mt-1 font-sans">Max additional borrow: <span className="font-mono">~{maxNewBorrow.toFixed(0)}</span></p>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-border rounded text-muted hover:border-secondary hover:text-secondary font-sans text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !amount || parseFloat(amount) <= 0 || maxNewBorrow <= 0}
              className="flex-1 py-2 bg-accent text-canvas rounded font-mono text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {loading ? 'Borrowing...' : 'Borrow'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
