import { useState } from 'react';
import { withdrawCollateral } from '../../services/damlApiVaultWrappers';

export default function WithdrawCollateralModal({ isOpen, onClose, onSuccess, vault }) {
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawValue, setWithdrawValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !vault) return null;

  const collateralAmount = parseFloat(vault.payload.collateralAmount);
  const collateralValue = parseFloat(vault.payload.collateralValue);
  const minRatio = parseFloat(vault.payload.minCollateralizationRatio);
  const principal = parseFloat(vault.payload.debtAmount ?? 0);
  const rate = parseFloat(vault.payload.borrowRate ?? 0);
  const lastAccrual = vault.payload.lastAccrualTime ? new Date(vault.payload.lastAccrualTime).getTime() : Date.now();
  const yearsElapsed = (Date.now() - lastAccrual) / (365.25 * 24 * 60 * 60 * 1000);
  const accruedDebt = principal > 0 ? principal * Math.pow(1 + rate, yearsElapsed) : 0;
  const minCollateralValue = accruedDebt > 0 ? accruedDebt * minRatio : 0;
  const maxWithdrawValue = accruedDebt > 0 ? collateralValue - minCollateralValue : collateralValue;
  const maxWithdrawAmount = collateralAmount;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const amt = withdrawAmount.trim();
      const val = withdrawValue.trim();
      if (!amt || parseFloat(amt) <= 0 || !val || parseFloat(val) <= 0) {
        setError('Enter positive amount and value');
        setLoading(false);
        return;
      }
      if (parseFloat(amt) > collateralAmount) {
        setError('Withdraw amount exceeds collateral');
        setLoading(false);
        return;
      }
      if (accruedDebt > 0 && parseFloat(val) > maxWithdrawValue) {
        setError('Withdrawal would make vault undercollateralized');
        setLoading(false);
        return;
      }
      await withdrawCollateral(vault.contractId, {
        withdrawAmount: parseFloat(amt),
        withdrawValue: parseFloat(val)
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
          <h2 className="text-base font-medium text-accent font-sans">Withdraw Collateral</h2>
          <button onClick={onClose} className="text-secondary hover:text-foreground text-xl font-sans">×</button>
        </div>
        <p className="text-secondary text-xs font-sans mb-4">
          Available: <span className="font-mono text-foreground">{vault.payload.collateralAmount} {vault.payload.collateralAsset}</span> (<span className="font-mono">${collateralValue.toLocaleString()}</span>).
          {accruedDebt > 0 && <> Max withdraw value to stay safe: ~$<span className="font-mono">{maxWithdrawValue.toFixed(0)}</span>.</>}
        </p>
        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger rounded text-danger text-sm font-sans">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Withdraw amount ({vault.payload.collateralAsset})</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max={maxWithdrawAmount}
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              placeholder={`Max ${maxWithdrawAmount}`}
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
            />
          </div>
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Withdraw value (USD)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={withdrawValue}
              onChange={(e) => setWithdrawValue(e.target.value)}
              placeholder={`Max ~${maxWithdrawValue.toFixed(0)}`}
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-border rounded text-muted hover:border-secondary hover:text-secondary font-sans text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !withdrawAmount || parseFloat(withdrawAmount) <= 0 || !withdrawValue || parseFloat(withdrawValue) <= 0}
              className="flex-1 py-2 bg-accent text-canvas rounded font-mono text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {loading ? 'Withdrawing...' : 'Withdraw'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
