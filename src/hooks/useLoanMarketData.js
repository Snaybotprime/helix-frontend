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

function normalizeLoanRequest(contract, currentParty) {
  const payload = contract?.payload ?? {};
  const isMine = partyMatches(payload.borrower, currentParty);

  return {
    contractId: contract?.contractId ?? null,
    templateId: contract?.templateId ?? null,
    borrower: payload.borrower ?? '',
    protocol: payload.protocol ?? '',
    vaultCid: payload.vaultCid ?? null,
    pccAmount: parseDecimal(payload.pccAmount),
    requestedAmount: parseDecimal(payload.requestedAmount),
    requestedAsset: payload.requestedAsset ?? '',
    maxInterestRateBps: parseInt(payload.maxInterestRateBps ?? 0, 10) || 0,
    requestedDurationDays: parseInt(payload.requestedDurationDays ?? 0, 10) || 0,
    preferredPaymentModel: payload.preferredPaymentModel ?? null,
    collateralRatio: parseDecimal(payload.collateralRatio),
    gracePeriodDays: parseInt(payload.gracePeriodDays ?? 0, 10) || 0,
    loanMarketCid: payload.loanMarketCid ?? null,
    createdAt: payload.createdAt ?? null,
    observers: Array.isArray(payload.observers) ? payload.observers : [],
    isMine,
    payload,
  };
}

function normalizeLoanContract(contract) {
  const payload = contract?.payload ?? {};
  const loanStatus = normalizeLoanStatus(payload.loanStatus);

  return {
    contractId: contract?.contractId ?? null,
    templateId: contract?.templateId ?? null,
    loanAmount: parseDecimal(payload.loanAmount),
    interestRateBps: parseInt(payload.interestRateBps ?? 0, 10) || 0,
    interestAccrued: parseDecimal(payload.interestAccrued),
    loanStatus,
    isClosed: loanStatus === 'Closed',
    payload,
  };
}

export default function useLoanMarketData() {
  const { loading: helixLoading, error: helixError, lastUpdated } = useHelixData();
  const [loanRequests, setLoanRequests] = useState([]);
  const [loanContracts, setLoanContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasLoadedRef = useRef(false);

  const packageId = getResolvedPackageId();
  const loanRequestTemplateId = buildTemplateId(packageId, 'V2LoanRequest', 'V2LoanRequest');
  const loanContractTemplateId = buildTemplateId(packageId, 'LoanContract', 'LoanContract');
  const currentParty = damlApi.getCurrentParty();
  const currentPartyIdentifier = getPartyIdentifier(currentParty);

  useEffect(() => {
    let cancelled = false;

    const fetchLoanMarketData = async () => {
      if (helixLoading) {
        if (!cancelled) setLoading(false);
        return;
      }

      if (!currentPartyIdentifier || !loanRequestTemplateId || !loanContractTemplateId) {
        if (!cancelled) {
          setLoanRequests([]);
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

        const requestContracts = await damlApi.query(loanRequestTemplateId).catch(() => []);
        if (cancelled) return;
        const contractContracts = await damlApi.query(loanContractTemplateId).catch(() => []);
        if (cancelled) return;

        setLoanRequests(Array.isArray(requestContracts) ? requestContracts : []);
        setLoanContracts(Array.isArray(contractContracts) ? contractContracts : []);
        setError(null);
        hasLoadedRef.current = true;
      } catch (err) {
        if (cancelled) return;
        setLoanRequests([]);
        setLoanContracts([]);
        setError(err?.message ?? 'Failed to load loan market data');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchLoanMarketData();

    return () => {
      cancelled = true;
    };
  }, [currentPartyIdentifier, helixLoading, lastUpdated, loanContractTemplateId, loanRequestTemplateId, packageId]);

  const data = useMemo(() => {
    const openRequests = loanRequests.map((contract) => normalizeLoanRequest(contract, currentParty));
    const myRequests = openRequests.filter((request) => request.isMine);
    const fillableRequests = openRequests.filter((request) => !request.isMine);
    const activeLoans = loanContracts
      .map((contract) => normalizeLoanContract(contract))
      .filter((loan) => !loan.isClosed);

    const totalLentVolume = activeLoans.reduce((sum, loan) => sum + loan.loanAmount, 0);
    const avgInterestRate = activeLoans.length > 0
      ? activeLoans.reduce((sum, loan) => sum + loan.interestRateBps, 0) / activeLoans.length
      : 0;

    return {
      openRequests,
      myRequests,
      fillableRequests,
      marketStats: {
        totalOpenRequests: openRequests.length,
        totalActiveLoans: activeLoans.length,
        avgInterestRate,
        totalLentVolume,
      },
    };
  }, [currentParty, loanContracts, loanRequests]);

  return {
    ...data,
    loanRequestTemplateId,
    loanContractTemplateId,
    loading: loading,
    error: error ?? helixError,
  };
}
