import { useState, useEffect } from 'react';
import { useHelixData } from '../../context/HelixDataContext';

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

export default function ComplianceDepositModal({
  isOpen,
  onClose,
  complianceSummary,
  onSuccess,
  initialTab = 'deposit',
}) {
  const [activeTab, setActiveTab] = useState(initialTab); // 'deposit' | 'lock'
  const [amount, setAmount] = useState('');
  const [selectedTier, setSelectedTier] = useState(null); // initialized from complianceSummary.lockTier
  const [step, setStep] = useState('input'); // 'input' | 'review' (Lock tab only)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const { cip0105Config } = useHelixData();
  const tiers = cip0105Config?.payload?.tiers ?? [];
  const parsedTiers = tiers.map(parseTier);

  useEffect(() => {
    if (isOpen && complianceSummary) {
      setActiveTab(initialTab);
      const currentTier = complianceSummary.lockTier;
      const tierToSet = currentTier > 0 ? currentTier : 1;
      setSelectedTier(tierToSet);
      const tierInfo = parsedTiers.find((t) => t.num === tierToSet);
      const tierPct = tierInfo?.pct ?? 0;
      const lifetimeEarnings = complianceSummary.lifetimeEarnings ?? 0;
      const lockedCC = complianceSummary.lockedCC ?? 0;
      if (lifetimeEarnings === 0) {
        setAmount('');
      } else {
        const suggestedAmount = Math.max(0, lifetimeEarnings * tierPct - lockedCC);
        setAmount(suggestedAmount > 0 ? suggestedAmount.toString() : '');
      }
    }
  }, [isOpen, initialTab, complianceSummary?.lockTier]);

  useEffect(() => {
    if (!isOpen) {
      setAmount('');
      setActiveTab('deposit');
      setSelectedTier(null);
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

  const handleAmountChange = (e) => {
    const val = e.target.value;
    if (val === '' || /^\d*\.?\d*$/.test(val)) {
      setAmount(val);
    }
  };

  const amountValue = parseFloat(amount);
  const isValidAmount = !isNaN(amountValue) && amountValue > 0;

  const formatCC = (val) => {
    const num = parseFloat(val);
    if (isNaN(num)) return '0.00';
    return num.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const handleDeposit = async () => {
    setLoading(true);
    setError(null);
    try {
      await damlApi.exercise(
        complianceSummary.templateId,
        complianceSummary.contractId,
        'Deposit',
        { amount: amount.trim() }
      );
      setSuccess(true);
      setSuccessMessage(`Deposited ${formatCC(amountValue)} CC`);
      await onSuccess?.();
    } catch (err) {
      setError(err?.message ?? 'Deposit failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLock = async () => {
    setLoading(true);
    setError(null);
    try {
      await damlApi.exercise(
        complianceSummary.templateId,
        complianceSummary.contractId,
        'Lock',
        { additionalCC: amount.trim(), targetTier: selectedTier }
      );
      const tierInfo = parsedTiers.find((tier) => tier.num === selectedTier);
      setSuccess(true);
      setSuccessMessage(
        `Locked ${formatCC(amountValue)} CC at Tier ${selectedTier} - Weight: ${tierInfo?.weight ?? 0}x`
      );
      await onSuccess?.();
    } catch (err) {
      setError(err?.message ?? 'Lock failed');
    } finally {
      setLoading(false);
    }
  };

  const tierInfo = parsedTiers.find((tier) => tier.num === selectedTier);
  const requiredPct = tierInfo?.pct ?? 0;
  const newLockedCC = complianceSummary?.lockedCC + (isValidAmount ? amountValue : 0);
  const newLockPct = complianceSummary?.lifetimeEarnings > 0
    ? newLockedCC / complianceSummary.lifetimeEarnings
    : 0;
  const tierMet = newLockPct >= requiredPct;

  if (!isOpen || !complianceSummary) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-canvas/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-panel border border-border rounded-lg max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 bg-panel border-b border-border px-4 py-3 flex items-center justify-between">
          <h2 className="text-lg font-mono font-semibold text-foreground">
            {activeTab === 'deposit' ? 'Deposit CC' : 'Lock CC'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-foreground text-xl leading-none"
          >
            &times;
          </button>
        </div>

        <div className="flex border-b border-border">
          <button
            type="button"
            onClick={() => {
              setActiveTab('deposit');
              setStep('input');
              setError(null);
            }}
            className={`flex-1 py-2.5 text-sm font-mono text-center transition-colors ${
              activeTab === 'deposit'
                ? 'text-accent border-b-2 border-accent'
                : 'text-muted hover:text-secondary'
            }`}
          >
            Deposit
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('lock');
              setStep('input');
              setError(null);
            }}
            className={`flex-1 py-2.5 text-sm font-mono text-center transition-colors ${
              activeTab === 'lock'
                ? 'text-accent border-b-2 border-accent'
                : 'text-muted hover:text-secondary'
            }`}
          >
            Lock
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
          ) : activeTab === 'deposit' ? (
            <>
              <div>
                <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">Amount</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={handleAmountChange}
                  placeholder="Enter CC amount"
                  className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
                  disabled={loading}
                />
              </div>

              <div className="mt-3 text-xs text-muted font-mono">
                Locked: {formatCC(complianceSummary.lockedCC)} CC
                {' '}|{' '}
                Unlocked: {formatCC(complianceSummary.unlockedCC)} CC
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
                  onClick={handleDeposit}
                  disabled={!isValidAmount || loading}
                  className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {loading ? 'Depositing...' : 'Deposit'}
                </button>
              </div>
            </>
          ) : step === 'input' ? (
            <>
              <div>
                <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">Amount to Lock</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={handleAmountChange}
                  placeholder="Enter CC amount to lock"
                  className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
                  disabled={loading}
                />
              </div>

              <div className="mt-4">
                <label className="text-xs text-muted uppercase tracking-wider mb-2 block">Select Tier</label>
                <div className="flex gap-3">
                  {parsedTiers.map((tier) => (
                    <button
                      type="button"
                      key={tier.num}
                      onClick={() => {
                        setSelectedTier(tier.num);
                        const lockedCC = complianceSummary?.lockedCC ?? 0;
                        const lifetimeEarnings = complianceSummary?.lifetimeEarnings ?? 0;
                        if (lifetimeEarnings === 0) {
                          setAmount('');
                        } else {
                          const suggestedAmount = Math.max(0, lifetimeEarnings * tier.pct - lockedCC);
                          setAmount(suggestedAmount > 0 ? suggestedAmount.toString() : '');
                        }
                      }}
                      className={`flex-1 p-3 rounded-lg border text-center transition-colors ${
                        selectedTier === tier.num
                          ? 'border-accent bg-accent/10'
                          : 'border-border bg-panel-hover hover:border-secondary'
                      }`}
                    >
                      <div className="text-sm font-mono text-foreground">Tier {tier.num}</div>
                      <div className="text-lg font-mono text-foreground mt-1">
                        {(tier.pct * 100).toFixed(0)}%
                      </div>
                      <div className="text-xs text-muted mt-0.5">{tier.weight}x weight</div>
                    </button>
                  ))}
                </div>
              </div>

              {isValidAmount && selectedTier && (
                <div className="mt-4 bg-canvas rounded p-3 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Current Lock</span>
                    <span className="font-mono text-foreground">
                      {formatCC(complianceSummary.lockedCC)} CC
                      {' '}
                      ({(complianceSummary.lockPercentage * 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">After Lock</span>
                    <span className="font-mono text-foreground">
                      {formatCC(newLockedCC)} CC ({(newLockPct * 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Tier {selectedTier} Requirement</span>
                    <span className={`font-mono ${tierMet ? 'text-success' : 'text-danger'}`}>
                      {tierMet ? 'PASS' : 'FAIL'} {(requiredPct * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Weight Multiplier</span>
                    <span className="font-mono text-foreground">{tierInfo?.weight ?? 0}x</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Lifetime Earnings</span>
                    <span className="font-mono text-foreground">
                      {formatCC(complianceSummary.lifetimeEarnings)} CC
                    </span>
                  </div>
                </div>
              )}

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
                  onClick={() => setStep('review')}
                  disabled={!isValidAmount || !selectedTier || !tierMet}
                  className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  Lock CC
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="bg-canvas rounded p-4 space-y-2">
                <div className="text-center mb-3">
                  <div className="text-xs text-muted uppercase tracking-wider">Confirm Lock</div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Amount</span>
                  <span className="font-mono text-foreground">{formatCC(amountValue)} CC</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Tier</span>
                  <span className="font-mono text-foreground">Tier {selectedTier}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">New Lock %</span>
                  <span className="font-mono text-foreground">{(newLockPct * 100).toFixed(1)}%</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Weight</span>
                  <span className="font-mono text-foreground">{tierInfo?.weight ?? 0}x</span>
                </div>
              </div>

              {error && <p className="text-sm text-danger mt-3">{error}</p>}

              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setStep('input');
                    setError(null);
                  }}
                  className="flex-1 border border-border text-secondary font-mono text-sm py-2.5 rounded hover:border-secondary transition-colors"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleLock}
                  disabled={loading}
                  className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {loading ? 'Locking CC...' : 'Confirm'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
