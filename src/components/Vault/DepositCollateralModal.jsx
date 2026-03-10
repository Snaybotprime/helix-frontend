import { useState, useEffect } from 'react';
import { depositCollateral } from '../../services/damlApiVaultWrappers';
import { useTickerData } from '../../hooks/useTickerData';

export default function DepositCollateralModal({ isOpen, onClose, onSuccess, vault }) {
  const { data: tickerData } = useTickerData();
  const [amount, setAmount] = useState('');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const asset = vault?.payload?.collateralAsset;
  const ccPrice = tickerData?.ccPrice != null ? parseFloat(tickerData.ccPrice) : null;
  const price = asset === 'CC' && ccPrice != null ? ccPrice : null;

  useEffect(() => {
    if (!isOpen) return;
    setAmount('');
    setValue('');
    setError(null);
  }, [isOpen]);

  useEffect(() => {
    if (amount && price) setValue(String(parseFloat(amount) * price));
  }, [amount, price]);

  if (!isOpen || !vault) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const amt = amount.trim();
      const val = value.trim();
      if (!amt || parseFloat(amt) <= 0 || !val || parseFloat(val) <= 0) {
        setError('Enter positive amount and value');
        setLoading(false);
        return;
      }
      await depositCollateral(vault.contractId, {
        additionalCollateralAmount: amt,
        additionalCollateralValue: val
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
          <h2 className="text-base font-medium text-accent font-sans">Deposit Collateral</h2>
          <button onClick={onClose} className="text-secondary hover:text-foreground text-xl font-sans">×</button>
        </div>
        <p className="text-secondary text-xs font-sans mb-4">
          Vault: <span className="font-mono text-foreground">{vault.payload.vaultId}</span>. Collateral: <span className="font-mono">{vault.payload.collateralAsset}</span>.
        </p>
        {error && (
          <div className="mb-4 p-3 bg-danger/10 border border-danger rounded text-danger text-sm font-sans">{error}</div>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Additional amount ({vault.payload.collateralAsset})</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
            />
          </div>
          <div>
            <label className="block text-secondary text-xs font-sans mb-1.5">Additional value (USD)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={price ? `~${price} per token` : 'Enter USD value'}
              className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="flex-1 py-2 border border-border rounded text-muted hover:border-secondary hover:text-secondary font-sans text-sm transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !amount || parseFloat(amount) <= 0 || !value || parseFloat(value) <= 0}
              className="flex-1 py-2 bg-accent text-canvas rounded font-mono text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {loading ? 'Depositing...' : 'Deposit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
