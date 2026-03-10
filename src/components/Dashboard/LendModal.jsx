import { useEffect, useMemo, useState } from 'react';

const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');

function parseDecimal(value) {
  const parsed = parseFloat(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseInteger(value) {
  const parsed = parseInt(value ?? 0, 10);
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

function getPartyIdentifier(currentParty) {
  if (!currentParty) return '';
  if (typeof currentParty === 'string') return currentParty;
  return currentParty.identifier ?? currentParty.displayName ?? '';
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

function getLoanRequestValue(loanRequest, fieldName) {
  return loanRequest?.[fieldName] ?? loanRequest?.payload?.[fieldName];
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

export default function LendModal({
  isOpen,
  onClose,
  loanRequest,
  onSuccess,
  party = null,
}) {
  const [step, setStep] = useState(1);
  const [offeredRateBps, setOfferedRateBps] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const currentParty = party ?? damlApi.getCurrentParty();
  const partyIdentifier = getPartyIdentifier(currentParty);
  const packageId = getResolvedPackageId();
  const fallbackTemplateId = buildTemplateId(packageId, 'V2LoanRequest', 'V2LoanRequest');

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setOfferedRateBps('');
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

  if (!isOpen || !loanRequest) return null;

  const borrower = getLoanRequestValue(loanRequest, 'borrower') ?? '—';
  const protocol = getLoanRequestValue(loanRequest, 'protocol') ?? '';
  const pccAmount = parseDecimal(getLoanRequestValue(loanRequest, 'pccAmount'));
  const requestedAmount = parseDecimal(getLoanRequestValue(loanRequest, 'requestedAmount'));
  const requestedAsset = getLoanRequestValue(loanRequest, 'requestedAsset') ?? 'CC';
  const maxRateBps = parseInteger(getLoanRequestValue(loanRequest, 'maxInterestRateBps'));
  const durationDays = parseInteger(getLoanRequestValue(loanRequest, 'requestedDurationDays'));
  const collateralRatio = parseDecimal(getLoanRequestValue(loanRequest, 'collateralRatio'));
  const paymentModel = getLoanRequestValue(loanRequest, 'preferredPaymentModel');
  const templateId = loanRequest.templateId ?? fallbackTemplateId;
  const contractId = loanRequest.contractId ?? null;
  const offeredRateValue = parseInteger(offeredRateBps);
  const isValidRate = offeredRateValue > 0 && offeredRateValue <= maxRateBps;

  const reviewRows = useMemo(() => ([
    { label: 'Borrower', value: borrower },
    { label: 'Collateral', value: `${formatAmount(pccAmount)} pCC` },
    { label: 'Requested Amount', value: `${formatAmount(requestedAmount)} ${requestedAsset}` },
    { label: 'Max Rate', value: `${maxRateBps} bps` },
    { label: 'Your Offer', value: `${offeredRateValue} bps` },
    { label: 'Duration', value: `${durationDays} days` },
    { label: 'Collateral Ratio', value: collateralRatio > 0 ? `${collateralRatio.toFixed(2)}x` : '—' },
  ]), [
    borrower,
    collateralRatio,
    durationDays,
    maxRateBps,
    offeredRateValue,
    pccAmount,
    requestedAmount,
    requestedAsset,
  ]);

  const handleRateChange = (event) => {
    const value = event.target.value;
    if (value === '' || /^\d*$/.test(value)) {
      setOfferedRateBps(value);
    }
  };

  const handleFillRequest = async () => {
    setLoading(true);
    setError(null);

    try {
      if (!partyIdentifier) {
        throw new Error('No active party selected');
      }

      if (!contractId) {
        throw new Error('Loan request contractId missing');
      }

      if (!paymentModel) {
        throw new Error('Loan request payment model missing');
      }

      const exerciseChoice = getExerciseChoice();

      await exerciseChoice(
        templateId,
        contractId,
        'FillRequest',
        {
          lender: partyIdentifier,
          offeredRateBps: offeredRateValue,
          agreedPaymentModel: paymentModel,
        },
        protocol || null
      );

      setSuccess(true);
      setSuccessMessage(
        `Submitted a ${offeredRateValue} bps funding offer for ${formatAmount(requestedAmount)} ${requestedAsset}`
      );
      await onSuccess?.();
    } catch (err) {
      setError(err?.message ?? 'FillRequest failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-canvas/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-panel border border-border rounded-lg max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 bg-panel border-b border-border px-4 py-3 flex items-center justify-between">
          <h2 className="text-lg font-mono font-semibold text-foreground">Lend Into Request</h2>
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
                  { id: 1, label: 'Offer' },
                  { id: 2, label: 'Review' },
                ]}
              />

              {step === 1 && (
                <>
                  <div className="bg-canvas rounded p-3 space-y-2">
                    <div className="flex justify-between text-xs gap-3">
                      <span className="text-muted">Borrower</span>
                      <span className="font-mono text-foreground text-right break-all">{borrower}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">pCC Pledged</span>
                      <span className="font-mono text-foreground">{formatAmount(pccAmount)} pCC</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Requested Amount</span>
                      <span className="font-mono text-foreground">{formatAmount(requestedAmount)} {requestedAsset}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Borrower Max Rate</span>
                      <span className="font-mono text-foreground">{maxRateBps} bps</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Duration</span>
                      <span className="font-mono text-foreground">{durationDays} days</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Collateral Ratio</span>
                      <span className="font-mono text-foreground">{collateralRatio > 0 ? `${collateralRatio.toFixed(2)}x` : '—'}</span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">
                      Your Offered Rate (bps)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={offeredRateBps}
                      onChange={handleRateChange}
                      placeholder={`Max ${maxRateBps}`}
                      className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
                      disabled={loading}
                    />
                  </div>

                  {!!offeredRateBps && !isValidRate && (
                    <p className="text-sm text-danger mt-3">
                      Offered rate must be between 1 and {maxRateBps} bps
                    </p>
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
                      disabled={!isValidRate || loading || !contractId}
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
                      onClick={handleFillRequest}
                      disabled={!isValidRate || loading || !contractId}
                      className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    >
                      {loading ? 'Funding...' : 'Confirm Offer'}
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
