import { useState, useEffect } from 'react';
import { useHelixData } from '../../context/HelixDataContext';
import { usePCCData } from '../../hooks/usePCCData';

const { damlApi } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');

function parseTier(tier) {
  if (Array.isArray(tier)) {
    return {
      num: parseInt(tier[0], 10),
      pct: parseFloat(tier[1]),
      weight: parseFloat(tier[2]),
    };
  }

  return {
    num: parseInt(tier?._1, 10),
    pct: parseFloat(tier?._2),
    weight: parseFloat(tier?._3),
  };
}

export default function MintPCCModal({ isOpen, onClose, complianceSummary, onSuccess }) {
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const { cip0105Config } = useHelixData();
  const { getExistingTokenCid } = usePCCData();
  const tiers = cip0105Config?.payload?.tiers ?? [];
  const parsedTiers = tiers.map(parseTier);

  useEffect(() => {
    if (!isOpen) {
      setAmount('');
      setError(null);
      setLoading(false);
      setSuccess(false);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const handleAmountChange = (e) => {
    const val = e.target.value;
    if (val === '' || /^\d*\.?\d*$/.test(val)) {
      setAmount(val);
    }
  };

  const formatCC = (val) => {
    const num = parseFloat(val);
    if (isNaN(num)) return '0.00';
    return num.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  if (!isOpen || !complianceSummary) return null;

  const currentTier = parseInt(complianceSummary.lockTier ?? 0, 10);
  const tierInfo = parsedTiers.find((tier) => tier.num === currentTier);
  const tierWeight = complianceSummary.weightMultiplier != null
    ? parseFloat(complianceSummary.weightMultiplier)
    : tierInfo?.weight;
  const vaultId = complianceSummary.vaultId ?? complianceSummary.contractId;
  const existingTokenCid = getExistingTokenCid(vaultId);
  const eligibleToMint = Math.max(
    0,
    parseFloat(complianceSummary.lockedCC ?? 0) - parseFloat(complianceSummary.pccMinted ?? 0)
  );
  const amountValue = parseFloat(amount);
  const isValidAmount = !isNaN(amountValue) && amountValue > 0 && amountValue <= eligibleToMint;
  const hasActiveTier = currentTier > 0;

  const handleMax = () => {
    setAmount(String(Math.max(0, eligibleToMint)));
  };

  const handleMint = async () => {
    setLoading(true);
    setError(null);
    try {
      await damlApi.exercise(
        complianceSummary.templateId,
        complianceSummary.contractId,
        'MintPCC',
        {
          mintAmount: amount.trim(),
          existingTokenCid: existingTokenCid ? existingTokenCid : null,
        }
      );
      setSuccess(true);
      await onSuccess?.();
    } catch (err) {
      setError(err?.message ?? 'Mint failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-canvas/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-panel border border-border rounded-lg max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 bg-panel border-b border-border px-4 py-3 flex items-center justify-between">
          <h2 className="text-lg font-mono font-semibold text-foreground">Mint pCC</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-foreground text-xl leading-none"
          >
            &times;
          </button>
        </div>

        <div className="p-4">
          {success ? (
            <div className="flex flex-col items-center justify-center py-8">
              <div className="text-3xl mb-3">✓</div>
              <p className="text-success font-mono text-sm text-center mb-4">
                Successfully minted {formatCC(amountValue)} pCC
              </p>
              <button
                type="button"
                onClick={() => {
                  setSuccess(false);
                  onClose();
                }}
                className="bg-accent text-canvas font-mono text-sm py-2.5 px-8 rounded hover:opacity-90"
              >
                Done
              </button>
            </div>
          ) : !hasActiveTier ? (
            <>
              <div className="bg-canvas rounded p-4">
                <p className="text-sm text-muted font-mono">
                  You must lock CC at a CIP-0105 tier before minting pCC.
                </p>
              </div>

              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 border border-border text-secondary font-mono text-sm py-2.5 rounded hover:border-secondary transition-colors"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="bg-canvas rounded p-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Locked CC</span>
                  <span className="font-mono text-foreground">{formatCC(complianceSummary.lockedCC)} CC</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Already Minted</span>
                  <span className="font-mono text-foreground">{formatCC(complianceSummary.pccMinted)} pCC</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Eligible to Mint</span>
                  <span className="font-mono text-accent">{formatCC(eligibleToMint)} pCC</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Current Tier</span>
                  <span className="font-mono text-foreground">
                    Tier {currentTier}
                    {Number.isFinite(tierWeight) ? ` - ${tierWeight}x` : ''}
                  </span>
                </div>
              </div>

              <p className="text-xs text-muted mt-4">
                pCC is a non-transferable claim ticket minted 1:1 against locked CC. It can only be
                pledged to the Helix lending module.
              </p>

              <div className="mt-4">
                <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">Amount</label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    onChange={handleAmountChange}
                    placeholder="Enter pCC amount"
                    className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 pr-16 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={handleMax}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-accent font-mono hover:text-foreground cursor-pointer"
                    disabled={loading}
                  >
                    MAX
                  </button>
                </div>
              </div>

              {error && <p className="text-sm text-danger mt-3">{error}</p>}

              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 border border-border text-secondary font-mono text-sm py-2.5 rounded hover:border-secondary transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleMint}
                  disabled={!isValidAmount || loading}
                  className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {loading ? 'Minting...' : 'Mint pCC'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
