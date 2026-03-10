import { useCallback, useEffect, useMemo, useState } from 'react';
import Panel from './Panel';
import OfferBoard from './OfferBoard';
import { useRoleDetection } from '../../hooks/useRoleDetection';
import { useHelixData } from '../../context/HelixDataContext';
const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');
import { getAccruedDebt, calculateHealthFactor } from '../../utils/helixMath';
import { cancelLoanRequest } from '../../services/damlApiVaultWrappers';

// PAYWALL: This component renders all features for all roles.
// Tier gating to be implemented post-M8.
// When implemented: hide sections based on user.tier from auth context.
// NOTE: getHealthFactorForDisplay uses calculateHealthFactor/100 — LoanPanel expects ratio (1.5) not percentage (150). Flag for future normalization.

const POLL_INTERVAL_MS = 15000;
const HEALTH_COLORS = {
  healthy: '#00ff88',
  atRisk: '#ffaa00',
  critical: '#ff4444',
};

const {
  queryLoanRequests,
  queryFundedVaults,
  createLoanRequest,
  fundLoanRequest,
  repayFundedVault,
  liquidateFundedVault,
  accrueInterest,
  getCurrentParty,
} = damlApi;

function normalize(value) {
  return String(value ?? '').trim().toLowerCase();
}

function partyMatches(candidateParty, currentParty) {
  if (!candidateParty || !currentParty) return false;
  const candidate = normalize(candidateParty);
  const identifier = normalize(currentParty.identifier);
  const displayName = normalize(currentParty.displayName);
  return (
    candidate === identifier ||
    candidate === displayName ||
    candidate.startsWith(`${identifier}::`) ||
    candidate.startsWith(`${displayName}::`)
  );
}

function formatParty(party) {
  if (!party) return '—';
  const match = String(party).match(/^([^:]+)::/);
  return match ? match[1] : String(party);
}

function truncateId(value) {
  const s = String(value ?? '');
  if (s.length <= 12) return s;
  return `${s.slice(0, 8)}...`;
}

function parseDecimal(value) {
  const n = parseFloat(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function getAccruedDebtFromPayload(payload) {
  const principal = parseDecimal(payload.debtAmount);
  const rate = parseDecimal(payload.borrowRate);
  const lastAccrual = payload.lastAccrualTime ? new Date(payload.lastAccrualTime).getTime() : Date.now();
  return getAccruedDebt(principal, rate, lastAccrual, Date.now());
}

function getHealthFactorForDisplay(payload) {
  const collateralValue = parseDecimal(payload.collateralValue);
  const accruedDebt = getAccruedDebtFromPayload(payload);
  const minRatio = parseDecimal(payload.minCollateralizationRatio);
  if (accruedDebt <= 0 || minRatio <= 0) return Infinity;
  return calculateHealthFactor(collateralValue, accruedDebt, minRatio) / 100;
}

function getHealthMeta(healthFactor) {
  if (!Number.isFinite(healthFactor)) {
    return { label: 'N/A', color: HEALTH_COLORS.healthy };
  }
  if (healthFactor < 1.0) {
    return { label: 'Critical', color: HEALTH_COLORS.critical };
  }
  if (healthFactor < 1.2) {
    return { label: 'At Risk', color: HEALTH_COLORS.atRisk };
  }
  return { label: 'Healthy', color: HEALTH_COLORS.healthy };
}

function formatExpiry(expiry) {
  if (!expiry) return '—';
  const d = new Date(expiry);
  if (Number.isNaN(d.getTime())) return String(expiry);
  return d.toLocaleString();
}

export default function LoanPanel({ highlight = false }) {
  const { role, loading: roleLoading, error: roleError } = useRoleDetection();
  const { vaults, vaultParameters, loading: helixLoading } = useHelixData();
  const [loanRequests, setLoanRequests] = useState([]);
  const [fundedVaults, setFundedVaults] = useState([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loanAmount, setLoanAmount] = useState('');
  const [interestRate, setInterestRate] = useState('');
  const [expiryDays, setExpiryDays] = useState('30');
  const [borrowerNote, setBorrowerNote] = useState('');
  const [loanDataLoading, setLoanDataLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionInFlight, setActionInFlight] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const currentParty = getCurrentParty();
  const nowTs = Date.now();

  const vaultParamsCid = vaultParameters?.contractId ?? null;
  const borrowerVaults = useMemo(() => (
    vaults.filter((vault) => partyMatches(vault?.payload?.owner, currentParty))
  ), [vaults, currentParty]);

  const refreshData = useCallback(async () => {
    try {
      const [requests, funded] = await Promise.all([
        queryLoanRequests(),
        queryFundedVaults(),
      ]);

      setLoanRequests(Array.isArray(requests) ? requests : []);
      setFundedVaults(Array.isArray(funded) ? funded : []);
      setError(null);
    } catch (err) {
      setError(err?.message ?? 'Failed to load loan data');
    } finally {
      setLoanDataLoading(false);
    }
  }, []);

  const loading = helixLoading || loanDataLoading;

  useEffect(() => {
    refreshData();
    const interval = setInterval(refreshData, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refreshData, refreshKey]);

  const borrowerRequests = useMemo(() => (
    loanRequests.filter((request) => partyMatches(request?.payload?.borrower, currentParty))
  ), [loanRequests, currentParty]);

  const borrowerFundedVaults = useMemo(() => (
    fundedVaults.filter((vault) => partyMatches(vault?.payload?.borrower, currentParty))
  ), [fundedVaults, currentParty]);

  const lenderOpenRequests = useMemo(() => (
    loanRequests.filter((request) => {
      const expiry = request?.payload?.expiry;
      if (!expiry) return false;
      return new Date(expiry).getTime() > Date.now();
    })
  ), [loanRequests]);

  const lenderFundedPositions = useMemo(() => (
    fundedVaults.filter((vault) => partyMatches(vault?.payload?.lender, currentParty))
  ), [fundedVaults, currentParty]);

  const atRiskVaults = useMemo(() => (
    fundedVaults.filter((vault) => getHealthFactorForDisplay(vault.payload) < 1.2)
  ), [fundedVaults]);

  const triggerRefresh = () => {
    setRefreshKey((k) => k + 1);
  };

  const withAction = async (action) => {
    if (actionInFlight) return;
    setActionInFlight(true);
    setActionError(null);
    try {
      await action();
      triggerRefresh();
    } catch (err) {
      setActionError(err?.message ?? 'Action failed');
    } finally {
      setActionInFlight(false);
    }
  };

  const handleCancelRequest = (requestCid) => withAction(async () => {
    await cancelLoanRequest(requestCid);
  });

  const handleFundRequest = (requestCid) => withAction(async () => {
    if (!currentParty?.identifier) throw new Error('Current party not found');
    await fundLoanRequest(requestCid, {
      lender: currentParty.identifier,
      lenderNote: null,
    });
  });

  const handleRepay = (vault) => withAction(async () => {
    const repayAmount = getAccruedDebtFromPayload(vault.payload);
    await repayFundedVault(vault.contractId, {
      repayAmount,
    });
  });

  const handleAccrue = (vaultCid) => withAction(async () => {
    await accrueInterest(vaultCid);
  });

  const handleLiquidate = (vaultCid) => withAction(async () => {
    if (!currentParty?.identifier) throw new Error('Current party not found');
    await liquidateFundedVault(vaultCid, {
      liquidator: currentParty.identifier,
    });
  });

  const handleCreateRequest = async (event) => {
    event.preventDefault();
    setActionError(null);

    if (!vaultParamsCid) {
      setActionError('Vault parameters contract not found');
      return;
    }
    if (!borrowerVaults[0]?.contractId) {
      setActionError('No borrower vault available to collateralize loan request');
      return;
    }
    if (!currentParty?.identifier) {
      setActionError('Current party not found');
      return;
    }

    const parsedLoanAmount = parseFloat(loanAmount);
    const parsedRatePct = parseFloat(interestRate);
    const parsedExpiryDays = parseInt(expiryDays, 10);

    if (!Number.isFinite(parsedLoanAmount) || parsedLoanAmount <= 0) {
      setActionError('Loan amount must be a positive number');
      return;
    }
    if (!Number.isFinite(parsedRatePct) || parsedRatePct < 0) {
      setActionError('Interest rate must be zero or greater');
      return;
    }
    if (!Number.isFinite(parsedExpiryDays) || parsedExpiryDays <= 0) {
      setActionError('Expiry days must be a positive integer');
      return;
    }

    await withAction(async () => {
      await createLoanRequest(vaultParamsCid, {
        borrower: currentParty.identifier,
        vaultCid: borrowerVaults[0].contractId,
        loanAmount: parsedLoanAmount,
        interestRate: parsedRatePct / 100,
        expiryDays: parsedExpiryDays,
        borrowerNote: borrowerNote.trim() ? borrowerNote.trim() : null,
      });
    });

    setShowCreateForm(false);
    setLoanAmount('');
    setInterestRate('');
    setExpiryDays('30');
    setBorrowerNote('');
  };

  const renderBorrowerView = () => (
    <div className="space-y-4">
      <section>
        <h3 className="text-secondary text-xs font-sans uppercase tracking-wide mb-2">Active Loan Requests</h3>
        {borrowerRequests.length === 0 ? (
          <div className="text-muted text-sm font-sans">No active positions</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-secondary text-xs font-sans border-b border-border">
                  <th className="pb-2 pr-3 font-medium">Request ID</th>
                  <th className="pb-2 pr-3 font-medium">Collateral</th>
                  <th className="pb-2 pr-3 font-medium">Amount</th>
                  <th className="pb-2 pr-3 font-medium">Rate</th>
                  <th className="pb-2 pr-3 font-medium">Expiry</th>
                  <th className="pb-2 pr-3 font-medium">Status</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {borrowerRequests.map((request) => {
                  const payload = request.payload;
                  const isExpired = new Date(payload.expiry).getTime() < nowTs;
                  return (
                    <tr key={request.contractId} className="border-b border-border hover:bg-panel-hover transition-colors">
                      <td className="py-1.5 pr-3 font-mono text-foreground">{truncateId(payload.requestId)}</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {parseDecimal(payload.collateralAmount).toFixed(2)} {payload.collateralAsset}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {parseDecimal(payload.requestedAmount).toLocaleString(undefined, { maximumFractionDigits: 2 })} {payload.debtAsset}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {(parseDecimal(payload.borrowRate) * 100).toFixed(2)}%
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-secondary">{formatExpiry(payload.expiry)}</td>
                      <td
                        className="py-1.5 pr-3 font-mono"
                        style={{ color: isExpired ? HEALTH_COLORS.atRisk : HEALTH_COLORS.healthy }}
                      >
                        {isExpired ? 'Expired' : 'Open'}
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          disabled={actionInFlight}
                          onClick={() => handleCancelRequest(request.contractId)}
                          className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h3 className="text-secondary text-xs font-sans uppercase tracking-wide mb-2">Active Funded Vaults</h3>
        {borrowerFundedVaults.length === 0 ? (
          <div className="text-muted text-sm font-sans">No active positions</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-secondary text-xs font-sans border-b border-border">
                  <th className="pb-2 pr-3 font-medium">Vault ID</th>
                  <th className="pb-2 pr-3 font-medium">Collateral</th>
                  <th className="pb-2 pr-3 font-medium">Debt</th>
                  <th className="pb-2 pr-3 font-medium">Rate</th>
                  <th className="pb-2 pr-3 font-medium">Health Factor</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {borrowerFundedVaults.map((vault) => {
                  const payload = vault.payload;
                  const accruedDebt = getAccruedDebtFromPayload(payload);
                  const healthFactor = getHealthFactorForDisplay(payload);
                  const healthMeta = getHealthMeta(healthFactor);
                  return (
                    <tr key={vault.contractId} className="border-b border-border hover:bg-panel-hover transition-colors">
                      <td className="py-1.5 pr-3 font-mono text-foreground">{truncateId(payload.vaultId)}</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {parseDecimal(payload.collateralAmount).toFixed(2)} {payload.collateralAsset}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {accruedDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })} {payload.debtAsset}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {(parseDecimal(payload.borrowRate) * 100).toFixed(2)}%
                      </td>
                      <td className="py-1.5 pr-3 font-mono" style={{ color: healthMeta.color }}>
                        {Number.isFinite(healthFactor) ? healthFactor.toFixed(2) : 'N/A'}
                      </td>
                      <td className="py-1.5">
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            disabled={actionInFlight}
                            onClick={() => handleRepay(vault)}
                            className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
                          >
                            Repay
                          </button>
                          <button
                            type="button"
                            disabled={actionInFlight}
                            onClick={() => handleAccrue(vault.contractId)}
                            className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
                          >
                            Accrue Interest
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <OfferBoard
        currentParty={currentParty}
        actionInFlight={actionInFlight}
        onActionStart={() => setActionInFlight(true)}
        onActionEnd={() => { setActionInFlight(false); triggerRefresh(); }}
        onActionError={(msg) => setActionError(msg)}
        lenderOfferTemplate={TEMPLATES.LenderOffer}
      />

      <section>
        {borrowerVaults.length === 0 ? (
          <div className="py-4 space-y-2">
            <p className="text-foreground text-sm font-sans">Deposit collateral first to unlock loan requests</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-secondary text-xs font-sans uppercase tracking-wide">Create Loan Request</h3>
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
              >
                {showCreateForm ? 'Close' : 'New Request'}
              </button>
            </div>
            {showCreateForm && (
          <form onSubmit={handleCreateRequest} className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input
              className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-mono text-foreground"
              placeholder="Loan Amount"
              value={loanAmount}
              onChange={(e) => setLoanAmount(e.target.value)}
              type="number"
              min="0"
              step="0.01"
            />
            <input
              className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-mono text-foreground"
              placeholder="Interest Rate (%)"
              value={interestRate}
              onChange={(e) => setInterestRate(e.target.value)}
              type="number"
              min="0"
              step="0.01"
            />
            {interestRate && !isNaN(parseFloat(interestRate)) && (
              <div className="text-muted text-xs font-mono mt-0.5">
                {parseFloat(interestRate).toFixed(2)}% APY · {Math.round(parseFloat(interestRate) * 100)} bps
              </div>
            )}
            <input
              className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-mono text-foreground"
              placeholder="Expiry Days"
              value={expiryDays}
              onChange={(e) => setExpiryDays(e.target.value)}
              type="number"
              min="1"
              step="1"
            />
            <input
              className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-mono text-foreground md:col-span-2"
              placeholder="Borrower Note (optional)"
              value={borrowerNote}
              onChange={(e) => setBorrowerNote(e.target.value)}
            />
            <div className="md:col-span-2 flex items-center justify-between">
              <span className="text-muted text-xs font-sans">
                Uses your first available vault as collateral source.
              </span>
              <button
                type="submit"
                disabled={actionInFlight}
                className="px-3 py-1.5 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
              >
                Submit Request
              </button>
            </div>
          </form>
            )}
          </>
        )}
      </section>
    </div>
  );

  const renderLenderView = () => (
    <div className="space-y-4">
      <section>
        <h3 className="text-secondary text-xs font-sans uppercase tracking-wide mb-2">Open Requests</h3>
        {lenderOpenRequests.length === 0 && lenderFundedPositions.length === 0 ? (
          <div className="text-muted text-sm font-sans">No open requests to fund</div>
        ) : lenderOpenRequests.length === 0 ? (
          <div className="text-muted text-sm font-sans">No active positions</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-secondary text-xs font-sans border-b border-border">
                  <th className="pb-2 pr-3 font-medium">Request ID</th>
                  <th className="pb-2 pr-3 font-medium">Borrower</th>
                  <th className="pb-2 pr-3 font-medium">Collateral</th>
                  <th className="pb-2 pr-3 font-medium">Amount</th>
                  <th className="pb-2 pr-3 font-medium">Rate</th>
                  <th className="pb-2 pr-3 font-medium">Expiry</th>
                  <th className="pb-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {lenderOpenRequests.map((request) => {
                  const payload = request.payload;
                  return (
                    <tr key={request.contractId} className="border-b border-border hover:bg-panel-hover transition-colors">
                      <td className="py-1.5 pr-3 font-mono text-foreground">{truncateId(payload.requestId)}</td>
                      <td className="py-1.5 pr-3 font-sans text-secondary">{truncateId(formatParty(payload.borrower))}</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {parseDecimal(payload.collateralAmount).toFixed(2)} {payload.collateralAsset}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {parseDecimal(payload.requestedAmount).toLocaleString(undefined, { maximumFractionDigits: 2 })} {payload.debtAsset}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {(parseDecimal(payload.borrowRate) * 100).toFixed(2)}%
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-secondary">{formatExpiry(payload.expiry)}</td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          disabled={actionInFlight}
                          onClick={() => handleFundRequest(request.contractId)}
                          className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
                        >
                          Fund
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h3 className="text-secondary text-xs font-sans uppercase tracking-wide mb-2">My Funded Positions</h3>
        {lenderFundedPositions.length === 0 ? (
          <div className="text-muted text-sm font-sans">No active positions</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-secondary text-xs font-sans border-b border-border">
                  <th className="pb-2 pr-3 font-medium">Vault ID</th>
                  <th className="pb-2 pr-3 font-medium">Borrower</th>
                  <th className="pb-2 pr-3 font-medium">Collateral</th>
                  <th className="pb-2 pr-3 font-medium">Debt</th>
                  <th className="pb-2 pr-3 font-medium">Rate</th>
                  <th className="pb-2 pr-3 font-medium">Health Factor</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {lenderFundedPositions.map((vault) => {
                  const payload = vault.payload;
                  const accruedDebt = getAccruedDebtFromPayload(payload);
                  const healthFactor = getHealthFactorForDisplay(payload);
                  const healthMeta = getHealthMeta(healthFactor);
                  return (
                    <tr key={vault.contractId} className="border-b border-border hover:bg-panel-hover transition-colors">
                      <td className="py-1.5 pr-3 font-mono text-foreground">{truncateId(payload.vaultId)}</td>
                      <td className="py-1.5 pr-3 font-sans text-secondary">{truncateId(formatParty(payload.borrower))}</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {parseDecimal(payload.collateralAmount).toFixed(2)} {payload.collateralAsset}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {accruedDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })} {payload.debtAsset}
                      </td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">
                        {(parseDecimal(payload.borrowRate) * 100).toFixed(2)}%
                      </td>
                      <td className="py-1.5 pr-3 font-mono" style={{ color: healthMeta.color }}>
                        {Number.isFinite(healthFactor) ? healthFactor.toFixed(2) : 'N/A'}
                      </td>
                      <td className="py-1.5 pr-3 font-mono" style={{ color: healthMeta.color }}>
                        {healthMeta.label}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <OfferBoard
        currentParty={currentParty}
        actionInFlight={actionInFlight}
        onActionStart={() => setActionInFlight(true)}
        onActionEnd={() => { setActionInFlight(false); triggerRefresh(); }}
        onActionError={(msg) => setActionError(msg)}
        lenderOfferTemplate={TEMPLATES.LenderOffer}
      />
    </div>
  );

  const renderLiquidatorView = () => (
    <section>
      <h3 className="text-secondary text-xs font-sans uppercase tracking-wide mb-2">At-Risk Positions</h3>
      {atRiskVaults.length === 0 ? (
        <div className="text-muted text-sm font-sans">No active positions</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-secondary text-xs font-sans border-b border-border">
                <th className="pb-2 pr-3 font-medium">Vault ID</th>
                <th className="pb-2 pr-3 font-medium">Borrower</th>
                <th className="pb-2 pr-3 font-medium">Collateral</th>
                <th className="pb-2 pr-3 font-medium">Debt</th>
                <th className="pb-2 pr-3 font-medium">Health Factor</th>
                <th className="pb-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {atRiskVaults.map((vault) => {
                const payload = vault.payload;
                const accruedDebt = getAccruedDebtFromPayload(payload);
                const healthFactor = getHealthFactorForDisplay(payload);
                const healthMeta = getHealthMeta(healthFactor);
                return (
                  <tr key={vault.contractId} className="border-b border-border hover:bg-panel-hover transition-colors">
                    <td className="py-1.5 pr-3 font-mono text-foreground">{truncateId(payload.vaultId)}</td>
                    <td className="py-1.5 pr-3 font-sans text-secondary">{truncateId(formatParty(payload.borrower))}</td>
                    <td className="py-1.5 pr-3 font-mono text-foreground">
                      {parseDecimal(payload.collateralAmount).toFixed(2)} {payload.collateralAsset}
                    </td>
                    <td className="py-1.5 pr-3 font-mono text-foreground">
                      {accruedDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })} {payload.debtAsset}
                    </td>
                    <td className="py-1.5 pr-3 font-mono" style={{ color: healthMeta.color }}>
                      {Number.isFinite(healthFactor) ? healthFactor.toFixed(2) : 'N/A'}
                    </td>
                    <td className="py-1.5">
                      <button
                        type="button"
                        disabled={actionInFlight}
                        onClick={() => handleLiquidate(vault.contractId)}
                        className="px-2 py-1 text-xs font-sans border rounded transition-colors"
                        style={{ borderColor: HEALTH_COLORS.critical, color: HEALTH_COLORS.critical }}
                      >
                        Liquidate
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  if (roleLoading || loading) {
    return (
      <>
        {highlight && (
          <style>{`
            @keyframes loanPanelPulse {
              0%   { border-color: var(--color-accent, #00ff88); box-shadow: 0 0 0 1px var(--color-accent, #00ff88); }
              60%  { border-color: var(--color-accent, #00ff88); box-shadow: 0 0 8px 2px var(--color-accent, #00ff88); }
              100% { border-color: var(--color-border, #2a2a3a); box-shadow: none; }
            }
            .loan-panel-highlight {
              animation: loanPanelPulse 1s ease-out forwards;
            }
          `}</style>
        )}
        <Panel title="Loan Market" className={highlight ? 'loan-panel-highlight' : ''}>
          <div className="text-secondary text-sm font-mono">Loading loan data...</div>
        </Panel>
      </>
    );
  }

  if (roleError || error) {
    return (
      <>
        {highlight && (
          <style>{`
            @keyframes loanPanelPulse {
              0%   { border-color: var(--color-accent, #00ff88); box-shadow: 0 0 0 1px var(--color-accent, #00ff88); }
              60%  { border-color: var(--color-accent, #00ff88); box-shadow: 0 0 8px 2px var(--color-accent, #00ff88); }
              100% { border-color: var(--color-border, #2a2a3a); box-shadow: none; }
            }
            .loan-panel-highlight {
              animation: loanPanelPulse 1s ease-out forwards;
            }
          `}</style>
        )}
        <Panel title="Loan Market" className={highlight ? 'loan-panel-highlight' : ''}>
          <div className="text-sm font-sans" style={{ color: HEALTH_COLORS.critical }}>
            Error: {roleError || error}
          </div>
        </Panel>
      </>
    );
  }

  return (
    <>
      {highlight && (
        <style>{`
          @keyframes loanPanelPulse {
            0%   { border-color: var(--color-accent, #00ff88); box-shadow: 0 0 0 1px var(--color-accent, #00ff88); }
            60%  { border-color: var(--color-accent, #00ff88); box-shadow: 0 0 8px 2px var(--color-accent, #00ff88); }
            100% { border-color: var(--color-border, #2a2a3a); box-shadow: none; }
          }
          .loan-panel-highlight {
            animation: loanPanelPulse 1s ease-out forwards;
          }
        `}</style>
      )}
      <Panel title="Loan Market" className={highlight ? 'loan-panel-highlight' : ''}>
        {role === 'borrower' && renderBorrowerView()}
        {role === 'lender' && renderLenderView()}
        {role === 'liquidator' && renderLiquidatorView()}
        {!role && <div className="text-muted text-sm font-sans">No active positions</div>}

        {actionError && (
          <div className="mt-3 text-sm font-sans" style={{ color: HEALTH_COLORS.critical }}>
            {actionError}
          </div>
        )}
      </Panel>
    </>
  );
}
