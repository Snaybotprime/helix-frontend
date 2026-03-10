import { useEffect, useMemo, useRef, useState } from 'react';
const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../services/damlApiV2.js')
  : require('../services/damlApi.js');
import { useHelixData } from '../context/HelixDataContext';

function normalize(value) {
  return String(value ?? '').trim().toLowerCase();
}

function parseDecimal(value) {
  const parsed = parseFloat(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getPartyIdentifier(currentParty) {
  if (!currentParty) return '';
  return typeof currentParty === 'string' ? currentParty : (currentParty.identifier ?? '');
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

function normalizeLoanStatus(value) {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  if (value && typeof value === 'object') {
    return value.constructor ?? value.tag ?? 'Unknown';
  }
  return 'Unknown';
}

function normalizeLoanContract(contract, currentParty) {
  const payload = contract?.payload ?? {};
  const loanStatus = normalizeLoanStatus(payload.loanStatus);
  const isBorrower = partyMatches(payload.borrower, currentParty);
  const isLender = partyMatches(payload.lender, currentParty);

  return {
    contractId: contract?.contractId ?? null,
    templateId: contract?.templateId ?? null,
    borrower: payload.borrower ?? '',
    lender: payload.lender ?? '',
    protocol: payload.protocol ?? '',
    vaultCid: payload.vaultCid ?? null,
    pccPledged: parseDecimal(payload.pccPledged),
    loanAmount: parseDecimal(payload.loanAmount),
    loanAsset: payload.loanAsset ?? '',
    interestRateBps: parseInt(payload.interestRateBps ?? 0, 10) || 0,
    interestAccrued: parseDecimal(payload.interestAccrued),
    originationTime: payload.originationTime ?? null,
    maturityTime: payload.maturityTime ?? null,
    repaidAmount: parseDecimal(payload.repaidAmount),
    loanStatus,
    lastInterestAccrual: payload.lastInterestAccrual ?? null,
    gracePeriodDays: parseInt(payload.gracePeriodDays ?? 0, 10) || 0,
    paymentModel: payload.paymentModel ?? null,
    lastPaymentTime: payload.lastPaymentTime ?? null,
    observers: Array.isArray(payload.observers) ? payload.observers : [],
    isBorrower,
    isLender,
    isClosed: loanStatus === 'Closed',
    payload,
  };
}

export default function useLoanData() {
  const { loading: helixLoading, error: helixError, lastUpdated } = useHelixData();
  const [loanContracts, setLoanContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasLoadedRef = useRef(false);

  const packageId = getResolvedPackageId();
  const loanTemplateId = buildTemplateId(packageId, 'LoanContract', 'LoanContract');
  const currentParty = damlApi.getCurrentParty();
  const currentPartyIdentifier = getPartyIdentifier(currentParty);

  useEffect(() => {
    let cancelled = false;

    const fetchLoanContracts = async () => {
      if (helixLoading) {
        if (!cancelled) setLoading(false);
        return;
      }

      if (!currentPartyIdentifier || !loanTemplateId) {
        if (!cancelled) {
          setLoanContracts([]);
          setLoading(false);
          setError(null);
        }
        return;
      }

      try {
        if (!cancelled && !hasLoadedRef.current) {
          setLoading(true);
        }

        const contracts = await damlApi.query(loanTemplateId);
        if (cancelled) return;

        setLoanContracts(Array.isArray(contracts) ? contracts : []);
        setError(null);
        hasLoadedRef.current = true;
      } catch (err) {
        if (cancelled) return;
        setLoanContracts([]);
        setError(err?.message ?? 'Failed to load loan contracts');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchLoanContracts();

    return () => {
      cancelled = true;
    };
  }, [currentPartyIdentifier, helixLoading, lastUpdated, loanTemplateId, packageId]);

  const data = useMemo(() => {
    const normalizedLoans = loanContracts
      .map((contract) => normalizeLoanContract(contract, currentParty))
      .filter((loan) => loan.isBorrower || loan.isLender);

    const borrowedLoans = normalizedLoans.filter((loan) => loan.isBorrower);
    const lentLoans = normalizedLoans.filter((loan) => loan.isLender);
    const activeBorrowedLoans = borrowedLoans.filter((loan) => !loan.isClosed);
    const activeLentLoans = lentLoans.filter((loan) => !loan.isClosed);

    return {
      loans: normalizedLoans,
      borrowedLoans,
      lentLoans,
      totalBorrowed: activeBorrowedLoans.reduce((sum, loan) => sum + loan.loanAmount, 0),
      totalLent: activeLentLoans.reduce((sum, loan) => sum + loan.loanAmount, 0),
      totalInterestAccrued: borrowedLoans.reduce((sum, loan) => sum + loan.interestAccrued, 0),
    };
  }, [currentParty, loanContracts]);

  return {
    ...data,
    templateId: loanTemplateId,
    loanTemplateId,
    loading: loading,
    error: error ?? helixError,
  };
}
