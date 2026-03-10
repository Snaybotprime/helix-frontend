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

function toDecimalString(value, maximumFractionDigits = 6) {
  const parsed = parseFloat(value ?? 0);
  if (!Number.isFinite(parsed)) return '0.0';

  const fixed = parsed.toFixed(maximumFractionDigits).replace(/\.?0+$/, '');
  return fixed.includes('.') ? fixed : `${fixed}.0`;
}

function toDamlTimeString(date = new Date()) {
  return date.toISOString().replace(/\.(\d{3})Z$/, '.$1000Z');
}

function normalize(value) {
  return String(value ?? '').trim().toLowerCase();
}

function getPartyIdentifier(currentParty) {
  if (!currentParty) return '';
  if (typeof currentParty === 'string') return currentParty;
  return currentParty.identifier ?? currentParty.displayName ?? '';
}

function partyMatches(candidateParty, currentParty) {
  const candidate = normalize(candidateParty);
  const partyIdentifier = normalize(getPartyIdentifier(currentParty));

  if (!candidate || !partyIdentifier) return false;

  return (
    candidate === partyIdentifier ||
    candidate.startsWith(`${partyIdentifier}::`)
  );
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

function getCreateContract() {
  if (typeof damlApi.createContract === 'function') {
    return damlApi.createContract.bind(damlApi);
  }

  return async () => {
    throw new Error('damlApiV2.createContract is not available');
  };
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

export default function BorrowModal({
  isOpen,
  onClose,
  complianceSummary,
  onSuccess,
  party = null,
}) {
  const [step, setStep] = useState(1);
  const [pccAmount, setPccAmount] = useState('');
  const [requestedAmount, setRequestedAmount] = useState('');
  const [maxInterestRateBps, setMaxInterestRateBps] = useState('');
  const [requestedDurationDays, setRequestedDurationDays] = useState('');
  const [loanMarket, setLoanMarket] = useState(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const currentParty = party ?? damlApi.getCurrentParty();
  const partyIdentifier = getPartyIdentifier(currentParty);
  const packageId = getResolvedPackageId();
  const loanRequestTemplateId = buildTemplateId(packageId, 'V2LoanRequest', 'V2LoanRequest');
  const loanMarketTemplateId = buildTemplateId(packageId, 'LoanMarket', 'LoanMarket');

  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setPccAmount('');
      setRequestedAmount('');
      setMaxInterestRateBps('');
      setRequestedDurationDays('');
      setLoanMarket(null);
      setMarketLoading(false);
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

  useEffect(() => {
    let cancelled = false;

    const fetchLoanMarket = async () => {
      if (!isOpen || !loanMarketTemplateId) return;

      try {
        setMarketLoading(true);
        const contracts = await damlApi.query(loanMarketTemplateId);
        if (cancelled) return;

        const activeContracts = Array.isArray(contracts) ? contracts : [];
        const selectedMarket = activeContracts.find((contract) => partyMatches(contract?.payload?.protocol, currentParty))
          ?? activeContracts[activeContracts.length - 1]
          ?? null;

        setLoanMarket(selectedMarket);

        if (!selectedMarket) {
          setError('No active LoanMarket contract found');
        }
      } catch (err) {
        if (cancelled) return;
        setLoanMarket(null);
        setError(err?.message ?? 'Failed to load LoanMarket');
      } finally {
        if (!cancelled) {
          setMarketLoading(false);
        }
      }
    };

    fetchLoanMarket();

    return () => {
      cancelled = true;
    };
  }, [currentParty, isOpen, loanMarketTemplateId]);

  const availablePcc = Math.max(
    0,
    parseDecimal(complianceSummary?.pccMinted) - parseDecimal(complianceSummary?.pccPledgedToLending)
  );
  const minimumCollateralRatio = Math.max(1.0, parseDecimal(loanMarket?.payload?.defaultCollateralRatio) || 1.5);
  const pccAmountValue = parseDecimal(pccAmount);
  const requestedAmountValue = parseDecimal(requestedAmount);
  const maxInterestRateValue = parseInteger(maxInterestRateBps);
  const durationDaysValue = parseInteger(requestedDurationDays);
  const collateralRatioValue = requestedAmountValue > 0 ? pccAmountValue / requestedAmountValue : 0;
  const maxBorrowable = pccAmountValue > 0 ? pccAmountValue / minimumCollateralRatio : 0;
  const suggestedMinimumPayment = requestedAmountValue > 0
    ? Math.max(requestedAmountValue / Math.max(durationDaysValue / 30, 1), 1)
    : 0;

  const collateralStepValid = pccAmountValue > 0 && pccAmountValue <= availablePcc;
  const termsStepValid = (
    requestedAmountValue > 0 &&
    requestedAmountValue <= maxBorrowable &&
    maxInterestRateValue > 0 &&
    durationDaysValue > 0
  );

  const reviewRows = useMemo(() => ([
    { label: 'Vault', value: complianceSummary?.vaultId ?? '—' },
    { label: 'Collateral', value: `${formatAmount(pccAmountValue)} pCC` },
    { label: 'Borrow Amount', value: `${formatAmount(requestedAmountValue)} CC` },
    { label: 'Rate Ceiling', value: `${maxInterestRateValue} bps` },
    { label: 'Duration', value: `${durationDaysValue} days` },
    { label: 'Collateral Ratio', value: collateralRatioValue > 0 ? `${collateralRatioValue.toFixed(2)}x` : '—' },
  ]), [
    collateralRatioValue,
    complianceSummary?.vaultId,
    durationDaysValue,
    maxInterestRateValue,
    pccAmountValue,
    requestedAmountValue,
  ]);

  if (!isOpen || !complianceSummary) return null;

  const handlePccAmountChange = (event) => {
    const value = event.target.value;
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setPccAmount(value);
    }
  };

  const handleRequestedAmountChange = (event) => {
    const value = event.target.value;
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setRequestedAmount(value);
    }
  };

  const handleIntegerChange = (setter) => (event) => {
    const value = event.target.value;
    if (value === '' || /^\d*$/.test(value)) {
      setter(value);
    }
  };

  const handleMaxCollateral = () => {
    setPccAmount(toDecimalString(availablePcc, 4));
  };

  const handleCreateLoanRequest = async () => {
    setLoading(true);
    setError(null);

    try {
      if (!partyIdentifier) {
        throw new Error('No active party selected');
      }

      if (!loanMarket?.contractId) {
        throw new Error('LoanMarket contract not available');
      }

      const createContract = getCreateContract();
      const preferredPaymentModel = {
        tag: 'FlexibleWithMinimum',
        value: {
          minMonthlyPayment: toDecimalString(suggestedMinimumPayment || requestedAmountValue, 4),
        },
      };

      await createContract(loanRequestTemplateId, {
        borrower: partyIdentifier,
        protocol: partyIdentifier,
        vaultCid: complianceSummary.contractId,
        pccAmount: toDecimalString(pccAmountValue, 4),
        requestedAmount: toDecimalString(requestedAmountValue, 4),
        requestedAsset: 'CC',
        maxInterestRateBps: maxInterestRateValue,
        requestedDurationDays: durationDaysValue,
        preferredPaymentModel,
        collateralRatio: toDecimalString(collateralRatioValue, 4),
        gracePeriodDays: parseInteger(loanMarket?.payload?.defaultGracePeriodDays) || 14,
        loanMarketCid: loanMarket.contractId,
        createdAt: toDamlTimeString(),
        observers: [],
      });

      setSuccess(true);
      setSuccessMessage(
        `Submitted a request to borrow ${formatAmount(requestedAmountValue)} CC against ${formatAmount(pccAmountValue)} pCC`
      );
      await onSuccess?.();
    } catch (err) {
      setError(err?.message ?? 'Loan request creation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" aria-modal="true" role="dialog">
      <div className="absolute inset-0 bg-canvas/80 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-panel border border-border rounded-lg max-w-lg w-full mx-4 max-h-[85vh] overflow-y-auto">
        <div className="sticky top-0 bg-panel border-b border-border px-4 py-3 flex items-center justify-between">
          <h2 className="text-lg font-mono font-semibold text-foreground">Borrow Against pCC</h2>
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
                  { id: 1, label: 'Collateral' },
                  { id: 2, label: 'Terms' },
                  { id: 3, label: 'Review' },
                ]}
              />

              <div className="bg-canvas rounded p-3 space-y-2 mb-4">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Available pCC</span>
                  <span className="font-mono text-accent">{formatAmount(availablePcc)} pCC</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Vault</span>
                  <span className="font-mono text-foreground">{complianceSummary.vaultId ?? '—'}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Collateral Floor</span>
                  <span className="font-mono text-foreground">{minimumCollateralRatio.toFixed(2)}x</span>
                </div>
              </div>

              {step === 1 && (
                <>
                  <div>
                    <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">
                      pCC Collateral
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={pccAmount}
                        onChange={handlePccAmountChange}
                        placeholder="Enter pCC amount"
                        className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 pr-16 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
                        disabled={loading}
                      />
                      <button
                        type="button"
                        onClick={handleMaxCollateral}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-accent font-mono hover:text-foreground cursor-pointer"
                        disabled={loading}
                      >
                        MAX
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-muted font-mono">
                    Minted: {formatAmount(complianceSummary.pccMinted)} pCC
                    {' '}|{' '}
                    Pledged: {formatAmount(complianceSummary.pccPledgedToLending)} pCC
                  </div>

                  {pccAmountValue > availablePcc && (
                    <p className="text-sm text-danger mt-3">Collateral exceeds available unpledged pCC</p>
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
                      disabled={!collateralStepValid || loading}
                      className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    >
                      Continue
                    </button>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">
                        Borrow Amount (CC)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={requestedAmount}
                        onChange={handleRequestedAmountChange}
                        placeholder="Enter borrow amount"
                        className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
                        disabled={loading}
                      />
                      <div className="text-xs text-muted font-mono mt-2">
                        Max borrowable: {formatAmount(maxBorrowable)} CC
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">
                        Max Interest Rate (bps)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={maxInterestRateBps}
                        onChange={handleIntegerChange(setMaxInterestRateBps)}
                        placeholder="Enter maximum rate"
                        className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
                        disabled={loading}
                      />
                    </div>

                    <div>
                      <label className="text-xs text-muted uppercase tracking-wider mb-1.5 block">
                        Duration (days)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={requestedDurationDays}
                        onChange={handleIntegerChange(setRequestedDurationDays)}
                        placeholder="Enter duration"
                        className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
                        disabled={loading}
                      />
                    </div>
                  </div>

                  <div className="bg-canvas rounded p-3 mt-4 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Collateral Ratio</span>
                      <span className={`font-mono ${collateralRatioValue >= minimumCollateralRatio ? 'text-success' : 'text-warning'}`}>
                        {collateralRatioValue > 0 ? `${collateralRatioValue.toFixed(2)}x` : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted">Market Ready</span>
                      <span className="font-mono text-foreground">
                        {marketLoading ? 'Loading...' : loanMarket?.contractId ? 'Yes' : 'No'}
                      </span>
                    </div>
                  </div>

                  {requestedAmountValue > maxBorrowable && (
                    <p className="text-sm text-danger mt-3">Borrow amount exceeds maximum supported by the collateral floor</p>
                  )}
                  {marketLoading && <p className="text-xs text-muted mt-3 font-mono">Loading LoanMarket...</p>}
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
                      onClick={() => {
                        setError(null);
                        setStep(3);
                      }}
                      disabled={!termsStepValid || marketLoading || !loanMarket?.contractId || loading}
                      className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    >
                      Review
                    </button>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="bg-canvas rounded p-3 space-y-2">
                    {reviewRows.map((row) => (
                      <div key={row.label} className="flex justify-between text-xs gap-3">
                        <span className="text-muted">{row.label}</span>
                        <span className="font-mono text-foreground text-right break-all">{row.value}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-xs gap-3">
                      <span className="text-muted">Payment Model</span>
                      <span className="font-mono text-foreground text-right">
                        FlexibleWithMinimum ({formatAmount(suggestedMinimumPayment)} CC / month)
                      </span>
                    </div>
                  </div>

                  {error && <p className="text-sm text-danger mt-3">{error}</p>}

                  <div className="flex gap-3 mt-4">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setStep(2);
                      }}
                      className="flex-1 border border-border text-secondary font-mono text-sm py-2.5 rounded hover:border-secondary transition-colors"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateLoanRequest}
                      disabled={!collateralStepValid || !termsStepValid || loading || !loanMarket?.contractId}
                      className="flex-1 bg-accent text-canvas font-mono text-sm py-2.5 rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                    >
                      {loading ? 'Submitting...' : 'Confirm Request'}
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
