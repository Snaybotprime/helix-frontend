import { useState, useEffect } from 'react';
import { useHelixData } from '../../context/HelixDataContext';
import { usePCCData } from '../../hooks/usePCCData';

const { damlApi } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');

function parseTier(t) {
  if (Array.isArray(t)) {
    return { num: parseInt(t[0], 10), pct: parseFloat(t[1]), weight: parseFloat(t[2]) };
  }
  return { num: parseInt(t?._1, 10), pct: parseFloat(t?._2), weight: parseFloat(t?._3) };
}

export default function UnlockModal({ isOpen, onClose, complianceSummary, onSuccess }) {
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState('input'); // 'input' | 'review'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const { cip0105Config } = useHelixData();
  const { getExistingTokenCid } = usePCCData();
  const tiers = cip0105Config?.payload?.tiers ?? [];
  const parsedTiers = tiers.map(parseTier);

  useEffect(() => {
    if (!isOpen) {
      setAmount('');
      setStep('input');
      setError(null);
      setLoading(false);
      setSuccess(false);
      setSuccessMessage('');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !complianceSummary) return null;

  const vaultId = complianceSummary.vaultId;
  const existingTokenCid = getExistingTokenCid(vaultId);

  const formatCC = (val) => {
    const num = parseFloat(val);
    if (isNaN(num)) return '0.00';
    return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const amountValue = parseFloat(amount);
  const isValidAmount = !isNaN(amountValue) && amountValue > 0;
  const handleAmountChange = (e) => {
    const val = e.target.value;
    if (val === '' || /^\d*\.?\d*$/.test(val)) setAmount(val);
  };

  const effectiveMax = complianceSummary.pccPledgedToLending > 0
    ? complianceSummary.lockedCC - complianceSummary.pccPledgedToLending
    : complianceSummary.lockedCC;

  const handleMax = () => setAmount(String(Math.max(0, effectiveMax)));

  const remainingLocked = complianceSummary.lockedCC - (isValidAmount ? amountValue : 0);
  const newLockPct = complianceSummary.lifetimeEarnings > 0
    ? remainingLocked / complianceSummary.lifetimeEarnings
    : 0;

  const currentTierInfo = parsedTiers.find((t) => t.num === complianceSummary.lockTier);
  const currentTierMet = currentTierInfo ? newLockPct >= currentTierInfo.pct : false;
  const newTier = currentTierMet ? complianceSummary.lockTier : 0;
  const newWeight = currentTierMet ? complianceSummary.weightMultiplier : 0;
  const tierLost = complianceSummary.lockTier > 0 && newTier === 0 && isValidAmount;

  const pccToBurn = complianceSummary.lockedCC > 0 && isValidAmount
    ? Math.min(complianceSummary.pccMinted, complianceSummary.pccMinted * amountValue / complianceSummary.lockedCC)
    : 0;

  const vestingRate = parseFloat(cip0105Config?.payload?.vestingRatePerDay ?? 0);
  const vestingDays = vestingRate > 0 ? Math.ceil(1 / vestingRate) : 365;
  const dailyUnlock = isValidAmount ? amountValue * vestingRate : 0;

  const exceedsLocked = isValidAmount && amountValue > complianceSummary.lockedCC;
  const bufferViolation = isValidAmount && remainingLocked < complianceSummary.pccPledgedToLending;
  const canSubmit = isValidAmount && !exceedsLocked && !bufferViolation && !loading;

  const handleUnlock = async () => {
    setLoading(true);
    setError(null);
    try {
      try {
        await damlApi.exercise(
          complianceSummary.templateId,
          complianceSummary.contractId,
          'InitiateUnlock',
          { unlockAmount: amount.trim(), currentTime: new Date().toISOString(), existingTokenCid }
        );
      } catch (exerciseErr) {
        if (exerciseErr?.message?.includes('Unexpected fields') && existingTokenCid != null) {
          console.warn('[UnlockModal] existingTokenCid not supported by contract, retrying without');
          await damlApi.exercise(
            complianceSummary.templateId,
            complianceSummary.contractId,
            'InitiateUnlock',
            { unlockAmount: amount.trim(), currentTime: new Date().toISOString() }
          );
        } else {
          throw exerciseErr;
        }
      }
      setSuccess(true);
      setSuccessMessage(
        `Unlock initiated - ${formatCC(amountValue)} CC entering ~${vestingDays}-day vesting`
      );
      await onSuccess?.();
    } catch (err) {
      setError(err?.message ?? 'Unlock failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-canvas/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-panel border border-border rounded-lg max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 bg-panel border-b border-border px-4 py-3 flex items-center justify-between">
          <h2 className="text-lg font-mono font-semibold text-foreground">Initiate Unlock</h2>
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
              <p className="text-success font-mono text-sm text-center mb-4">{successMessage}</p>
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
          ) : step === 'input' ? (
            <>
              <div>
                <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">Amount</label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={amount}
                    onChange={handleAmountChange}
                    placeholder="Enter CC amount to unlock"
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

              {isValidAmount && (
                <div className="bg-canvas rounded p-3 mt-4 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Current Locked</span>
                    <span className="font-mono text-foreground">{formatCC(complianceSummary.lockedCC)} CC</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">After Unlock</span>
                    <span className="font-mono text-foreground">{formatCC(remainingLocked)} CC</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Current Lock %</span>
                    <span className="font-mono text-foreground">{(complianceSummary.lockPercentage * 100).toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">New Lock %</span>
                    <span className="font-mono text-foreground">{(newLockPct * 100).toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Current Tier</span>
                    <span className="font-mono text-foreground">
                      Tier {complianceSummary.lockTier} - {complianceSummary.weightMultiplier}x
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">New Tier</span>
                    <span className={`font-mono ${tierLost ? 'text-danger' : 'text-foreground'}`}>
                      {newTier > 0 ? `Tier ${newTier} - ${newWeight}x` : 'Tier Lost - 0.0x'}
                    </span>
                  </div>
                  {complianceSummary.pccMinted > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">pCC to Burn</span>
                      <span className="font-mono text-foreground">{formatCC(pccToBurn)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Vesting Duration</span>
                    <span className="font-mono text-foreground">~{vestingDays} days</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Daily Unlock</span>
                    <span className="font-mono text-foreground">{formatCC(dailyUnlock)} CC/day</span>
                  </div>
                </div>
              )}

              {tierLost && (
                <div className="bg-red-500/10 border border-red-500/30 rounded p-3 mt-3 text-sm text-red-400">
                  Warning: This unlock will remove your tier status. Weight multiplier drops to 0.
                </div>
              )}

              {pccToBurn > 0 && (
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded p-3 mt-2 text-sm text-yellow-400">
                  Warning: {formatCC(pccToBurn)} pCC will be proportionally burned.
                </div>
              )}

              {exceedsLocked && <p className="text-sm text-danger mt-3">Exceeds locked balance</p>}
              {bufferViolation && (
                <p className="text-sm text-danger mt-3">Remaining locked CC insufficient for pledged pCC</p>
              )}
              {error && <p className="text-sm text-danger mt-3">{error}</p>}

              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="border border-border text-secondary font-mono text-sm py-2.5 px-6 rounded hover:border-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep('review')}
                  disabled={!canSubmit}
                  className="bg-accent text-canvas font-mono text-sm py-2.5 px-6 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Review Unlock
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="bg-canvas rounded p-4 space-y-2">
                <div className="text-center mb-3">
                  <div className="text-xs text-muted uppercase tracking-wider">Confirm Unlock</div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Amount</span>
                  <span className="font-mono text-foreground">{formatCC(amountValue)} CC</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Tier</span>
                  <span className={`font-mono ${tierLost ? 'text-danger' : 'text-foreground'}`}>
                    Tier {complianceSummary.lockTier} -&gt; {newTier > 0 ? `Tier ${newTier}` : '0'}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Weight</span>
                  <span className="font-mono text-foreground">
                    {complianceSummary.weightMultiplier}x -&gt; {newWeight}x
                  </span>
                </div>
                {pccToBurn > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted">pCC Burned</span>
                    <span className="font-mono text-foreground">{formatCC(pccToBurn)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Vesting</span>
                  <span className="font-mono text-foreground">
                    ~{vestingDays} days at {formatCC(dailyUnlock)} CC/day
                  </span>
                </div>
              </div>

              <p className="text-xs text-muted mt-3">
                Warning: This begins a vesting period. Unlocking CC cannot be easily reversed.
              </p>

              {error && <p className="text-sm text-danger mt-3">{error}</p>}

              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setStep('input');
                    setError(null);
                  }}
                  className="border border-border text-secondary font-mono text-sm py-2.5 px-6 rounded hover:border-secondary"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleUnlock}
                  disabled={loading}
                  className="bg-red-500/20 text-red-400 border border-red-500/30 font-mono text-sm py-2.5 rounded hover:bg-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed px-6"
                >
                  {loading ? 'Unlocking...' : 'Confirm Unlock'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
