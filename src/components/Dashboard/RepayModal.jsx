import { useEffect, useMemo, useState } from 'react';

const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');

function parseDecimal(value) {
  const parsed = parseFloat(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatAmount(value, maximumFractionDigits = 2) {
  const parsed = parseFloat(value ?? 0);
  if (!Number.isFinite(parsed)) return '0.00';

  return parsed.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits,
  });
}

function toDecimalString(value, maximumFractionDigits = 6) {
  const parsed = parseFloat(value ?? 0);
  if (!Number.isFinite(parsed)) return '0.0';

  const fixed = parsed.toFixed(maximumFractionDigits).replace(/\.?0+$/, '');
  return fixed.includes('.') ? fixed : `${fixed}.0`;
}

function getResolvedPackageId() {
  const configuredPackageId = (process.env.REACT_APP_HELIX_PACKAGE_ID || '').trim();
  if (configuredPackageId) return configuredPackageId;

  try {
    return String(TEMPLATES.ComplianceVault).split(':')[0] || '';
  } catch {
    return '';
  }
}

function buildTemplateId(packageId, moduleName, entityName) {
  return packageId ? `${packageId}:${moduleName}:${entityName}` : '';
}

function getLoanValue(loan, fieldName) {
  return loan?.[fieldName] ?? loan?.payload?.[fieldName];
}

function getExerciseChoice() {
  if (typeof damlApi.exerciseChoice === 'function') {
    return damlApi.exerciseChoice.bind(damlApi);
  }

  return (templateId, contractId, choice, choiceArgument, actAsParty = null) =>
    damlApi.exercise(templateId, contractId, choice, choiceArgument, actAsParty);
}

function StepIndicator({ steps, currentStep }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      {steps.map((step, index) => {
        const isActive = currentStep === step.id;
        const isComplete = currentStep > step.id;

        return (
          <div key={step.id} className="flex items-center flex-1 min-w-0">
            <div
              className={`h-7 w-7 rounded-full border flex items-center justify-center text-xs font-mono ${
                isActive || isComplete
                  ? 'border-accent bg-accent text-canvas'
                  : 'border-border text-muted'
              }`}
            >
              {index + 1}
            </div>
            <div className="ml-2 min-w-0">
              <div className={`text-[11px] font-mono uppercase tracking-wider ${isActive || isComplete ? 'text-accent' : 'text-muted'}`}>
                {step.label}
              </div>
            </div>
            {index < steps.length - 1 && (
              <div className={`mx-2 h-px flex-1 ${isComplete ? 'bg-accent' : 'bg-border'}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function RepayModal({
  isOpen,
  onClose,
  loan,
  onSuccess,
}) {
  const [step, setStep] = useState(1);
  const [repayAmount, setRepayAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const packageId = getResolvedPackageId();
  const fallbackTemplateId = buildTemplateId(packageId, 'LoanContract', 'LoanContract');

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setRepayAmount('');
      setLoading(false);
      setError(null);
      setSuccess(false);
      setSuccessMessage('');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === 'Escape') onClose();
    };

    if (isOpen) window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !loan) return null;

  const loanAmount = parseDecimal(getLoanValue(loan, 'loanAmount'));
  const interestAccrued = parseDecimal(getLoanValue(loan, 'interestAccrued'));
  const repaidAmount = parseDecimal(getLoanValue(loan, 'repaidAmount'));
  const loanAsset = getLoanValue(loan, 'loanAsset') ?? 'CC';
  const totalDue = Math.max(0, loanAmount + interestAccrued - repaidAmount);
  const totalOwed = loanAmount + interestAccrued;
  const progress = totalOwed > 0 ? Math.min(100, (repaidAmount / totalOwed) * 100) : 0;
  const repayAmountValue = parseDecimal(repayAmount);
  const remainingAfterRepay = Math.max(0, totalDue - repayAmountValue);
  const templateId = loan.templateId ?? fallbackTemplateId;
  const contractId = loan.contractId ?? null;
  const isValidAmount = repayAmountValue > 0 && repayAmountValue <= totalDue;

  const reviewRows = useMemo(() => ([
    { label: 'Principal', value: `${formatAmount(loanAmount)} ${loanAsset}` },
    { label: 'Accrued Interest', value: `${formatAmount(interestAccrued)} ${loanAsset}` },
    { label: 'Already Repaid', value: `${formatAmount(repaidAmount)} ${loanAsset}` },
    { label: 'Remaining Due', value: `${formatAmount(totalDue)} ${loanAsset}` },
    { label: 'Repayment', value: `${formatAmount(repayAmountValue)} ${loanAsset}` },
    { label: 'Remaining After', value: `${formatAmount(remainingAfterRepay)} ${loanAsset}` },
  ]), [
    interestAccrued,
    loanAmount,
    loanAsset,
    remainingAfterRepay,
    repaidAmount,
    repayAmountValue,
    totalDue,
  ]);

  const handleAmountChange = (event) => {
    const value = event.target.value;
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setRepayAmount(value);
    }
  };

  const handleMax = () => {
    setRepayAmount(toDecimalString(totalDue, 4));
  };

  const handleRepay = async () => {
    setLoading(true);
    setError(null);

    try {
      if (!contractId) {
        throw new Error('Loan contractId missing');
      }

      const exerciseChoice = getExerciseChoice();

      await exerciseChoice(
        templateId,
        contractId,
        'Repay',
        {
          repayAmount: toDecimalString(repayAmountValue, 4),
        }
      );

      setSuccess(true);
      setSuccessMessage(`Submitted a repayment of ${formatAmount(repayAmountValue)} ${loanAsset}`);
      await onSuccess?.();
    } catch (err) {
      setError(err?.message ?? 'Repayment failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-canvas/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-panel border border-border rounded-lg max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 bg-panel border-b border-border px-4 py-3 flex items-center justify-between">
          <h2 className="text-lg font-mono font-semibold text-foreground">Repay Loan</h2>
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
          ) : (
            <>
              <StepIndicator
                currentStep={step}
                steps={[
                  { id: 1, label: 'Amount' },
                  { id: 2, label: 'Review' },
                ]}
              />

              {step === 1 && (
                <>
                  <div className="bg-canvas rounded p-3 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Principal</span>
                      <span className="font-mono text-foreground">{formatAmount(loanAmount)} {loanAsset}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Accrued Interest</span>
                      <span className="font-mono text-foreground">{formatAmount(interestAccrued)} {loanAsset}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Total Due</span>
                      <span className="font-mono text-accent">{formatAmount(totalDue)} {loanAsset}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Repayment Progress</span>
                      <span className="font-mono text-foreground">{progress.toFixed(1)}%</span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">
                      Repay Amount
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={repayAmount}
                        onChange={handleAmountChange}
                        placeholder={`Max ${formatAmount(totalDue)}`}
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

                  {repayAmountValue > totalDue && (
                    <p className="text-sm text-danger mt-3">Repayment exceeds the remaining amount due</p>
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
                      onClick={() => {
                        setError(null);
                        setStep(2);
                      }}
                      disabled={!isValidAmount || loading || !contractId}
                      className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    >
                      Review
                    </button>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="bg-canvas rounded p-3 space-y-2">
                    {reviewRows.map((row) => (
                      <div key={row.label} className="flex justify-between text-xs gap-3">
                        <span className="text-muted">{row.label}</span>
                        <span className="font-mono text-foreground text-right break-all">{row.value}</span>
                      </div>
                    ))}
                  </div>

                  {error && <p className="text-sm text-danger mt-3">{error}</p>}

                  <div className="flex gap-3 mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setStep(1);
                      }}
                      className="flex-1 border border-border text-secondary font-mono text-sm py-2.5 rounded hover:border-secondary transition-colors"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleRepay}
                      disabled={!isValidAmount || loading || !contractId}
                      className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    >
                      {loading ? 'Repaying...' : 'Confirm Repayment'}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
