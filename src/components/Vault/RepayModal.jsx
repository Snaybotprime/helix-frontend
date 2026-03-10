import { useState } from 'react';
import { repayVault } from '../../services/damlApiVaultWrappers';

export default function RepayModal({ isOpen, onClose, onSuccess, vault }) {
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !vault) return null;

  const principal = parseFloat(vault.payload.debtAmount ?? 0);
  const rate = parseFloat(vault.payload.borrowRate ?? 0);
  const lastAccrual = vault.payload.lastAccrualTime ? new Date(vault.payload.lastAccrualTime).getTime() : Date.now();
  const yearsElapsed = (Date.now() - lastAccrual) / (365.25 * 24 * 60 * 60 * 1000);
  const accruedDebt = principal > 0 ? principal * Math.pow(1 + rate, yearsElapsed) : 0;
  const accruedInterest = accruedDebt - principal;
  const debtAsset = vault.payload.debtAsset;
  const rateDisplay = vault.payload.borrowRate != null && !Number.isNaN(rate)
    ? (rate * 100).toFixed(1) + '% APY'
    : '—';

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
      if (parseFloat(val) > accruedDebt) {
        setError('Repay amount exceeds debt (with interest)');
        setLoading(false);
        return;
      }
      await repayVault(vault.contractId, {
        repayAmount: parseFloat(val)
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
          <h2 className="text-base font-medium text-accent font-sans">Repay Debt</h2>
          <button onClick={onClose} className="text-secondary hover:text-foreground text-xl font-sans">×</button>
        </div>
        <div className="text-secondary text-xs font-sans mb-4 space-y-1">
          <p>Debt breakdown:</p>
          <p>Principal: <span className="font-mono text-foreground">{debtAsset} {principal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></p>
          <p>Accrued interest (<span className="font-mono">{rateDisplay}</span>): <span className="font-mono text-success">+{debtAsset} {accruedInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></p>
          <p className="font-medium text-foreground">Total debt: <span className="font-mono">{debtAsset} {accruedDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></p>
        </div>
        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger rounded text-danger text-sm font-sans">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Repay amount ({debtAsset})</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={accruedDebt}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Max ${accruedDebt.toFixed(2)}`}
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
            />
            <button type="button" onClick={() => setAmount(String(accruedDebt.toFixed(2)))} className="text-xs text-accent font-sans mt-1 hover:underline">
              Repay full debt
            </button>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-border rounded text-muted hover:border-secondary hover:text-secondary font-sans text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !amount || parseFloat(amount) <= 0 || parseFloat(amount) > accruedDebt}
              className="flex-1 py-2 bg-accent text-canvas rounded font-mono text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {loading ? 'Repaying...' : 'Repay'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
