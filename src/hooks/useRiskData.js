import { useEffect, useMemo, useRef, useState } from 'react';
import { useHelixData } from '../context/HelixDataContext';
import { getAccruedDebt, calculateHealthFactor } from '../utils/helixMath';
import useLoanData from './useLoanData';

const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../services/damlApiV2.js')
  : require('../services/damlApi.js');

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

function parseDecimal(value) {
  const n = parseFloat(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function parseMaturityMs(value) {
  if (value == null) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : null;
}

function getRiskLevel(collateralRatioPercent) {
  if (collateralRatioPercent > 200) return 'Safe';
  if (collateralRatioPercent >= 150) return 'Moderate';
  return 'At Risk';
}

function normalizeVestingRedirection(entry) {
  if (Array.isArray(entry) && entry.length >= 3) {
    return { redirectTo: entry[0], amount: parseDecimal(entry[1]), loanRef: String(entry[2] ?? '') };
  }
  if (entry && typeof entry === 'object') {
    return {
      redirectTo: entry.redirectTo ?? entry[0],
      amount: parseDecimal(entry.amount ?? entry[1]),
      loanRef: String(entry.loanRef ?? entry[2] ?? ''),
    };
  }
  return null;
}

export function useRiskData() {
  const { vaults, complianceVaults, loading, error } = useHelixData();
  const { borrowedLoans, loading: loanLoading } = useLoanData();

  const packageId = getResolvedPackageId();
  const insuranceFundTemplateId = buildTemplateId(packageId, 'InsuranceFund', 'InsuranceFund');

  const [insuranceFundContracts, setInsuranceFundContracts] = useState([]);
  const [insuranceFundLoading, setInsuranceFundLoading] = useState(true);
  const [insuranceFundError, setInsuranceFundError] = useState(null);
  const hasLoadedInsuranceRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    if (!insuranceFundTemplateId) {
      setInsuranceFundContracts([]);
      setInsuranceFundLoading(false);
      return undefined;
    }
    if (!hasLoadedInsuranceRef.current) setInsuranceFundLoading(true);
    setInsuranceFundError(null);
    damlApi
      .query(insuranceFundTemplateId)
      .then((raw) => {
        if (cancelled) return;
        const list = Array.isArray(raw) ? raw : [];
        setInsuranceFundContracts(list);
        hasLoadedInsuranceRef.current = true;
      })
      .catch((err) => {
        if (!cancelled) {
          setInsuranceFundError(err?.message ?? 'Insurance fund query failed');
          setInsuranceFundContracts([]);
        }
      })
      .finally(() => {
        if (!cancelled) setInsuranceFundLoading(false);
      });
    return () => { cancelled = true; };
  }, [insuranceFundTemplateId, packageId]);

  const vaultData = useMemo(() => {
    let totalCollateral = 0;
    let totalDebt = 0;
    const vaultRisks = [];

    vaults.forEach((vault) => {
      const collateralValue = parseFloat(vault.payload.collateralValue) || 0;
      const collateralAmount = parseFloat(vault.payload.collateralAmount) || 0;
      const principal = parseFloat(vault.payload.debtAmount ?? 0);
      const rate = parseFloat(vault.payload.borrowRate ?? 0);
      const lastAccrual = vault.payload.lastAccrualTime
        ? new Date(vault.payload.lastAccrualTime).getTime()
        : Date.now();
      const debt = getAccruedDebt(principal, rate, lastAccrual, Date.now());
      const minRatio = parseFloat(vault.payload.minCollateralizationRatio) || 1.5;

      totalCollateral += collateralValue;
      totalDebt += debt;

      const collateralRatio = debt > 0 ? (collateralValue / debt) * 100 : 0;
      const healthFactor = calculateHealthFactor(collateralValue, debt, minRatio);

      const liquidationPrice = collateralAmount > 0
        ? (debt * minRatio) / collateralAmount
        : 0;
      const currentPrice = collateralAmount > 0
        ? collateralValue / collateralAmount
        : 0;
      const liquidationDistance = currentPrice > 0
        ? ((currentPrice - liquidationPrice) / currentPrice) * 100
        : 0;

      const riskLevel = getRiskLevel(collateralRatio);

      vaultRisks.push({
        id: vault.contractId,
        owner: vault.payload.owner,
        asset: vault.payload.collateralAsset || '—',
        collateralRatio,
        healthFactor,
        liquidationPrice,
        liquidationDistance,
        riskLevel,
      });
    });

    const protocolHealth = totalDebt > 0
      ? (totalCollateral / totalDebt) * 100
      : null;

    const riskDistribution = vaultRisks.reduce(
      (acc, v) => {
        if (v.riskLevel === 'Safe') acc.safe += 1;
        else if (v.riskLevel === 'Moderate') acc.moderate += 1;
        else acc.atRisk += 1;
        return acc;
      },
      { safe: 0, moderate: 0, atRisk: 0 }
    );

    return {
      protocolHealth,
      totalCollateral,
      totalDebt,
      vaultRisks,
      riskDistribution,
    };
  }, [vaults]);

  const loanRiskAndVesting = useMemo(() => {
    const now = Date.now();
    const msPerDay = 86400000;

    const activeRepaying = (borrowedLoans || []).filter(
      (loan) => loan.loanStatus === 'Active' || loan.loanStatus === 'Repaying'
    );

    let totalCoverage = 0;
    const withDays = activeRepaying.map((loan) => {
      const maturityMs = parseMaturityMs(loan.maturityTime);
      const daysUntilMaturity = maturityMs != null ? (maturityMs - now) / msPerDay : null;
      const graceDays = loan.gracePeriodDays ?? 0;
      const daysUntilDefault = daysUntilMaturity != null ? daysUntilMaturity + graceDays : null;
      const totalOwed = loan.loanAmount + loan.interestAccrued - loan.repaidAmount;
      if (Number.isFinite(totalOwed) && totalOwed > 0) totalCoverage += totalOwed;
      return {
        ...loan,
        daysUntilMaturity: daysUntilMaturity != null ? Math.floor(daysUntilMaturity) : null,
        daysUntilDefault: daysUntilDefault != null ? Math.floor(daysUntilDefault) : null,
      };
    });

    const nearestDefault = withDays
      .filter((l) => l.daysUntilDefault != null)
      .sort((a, b) => a.daysUntilDefault - b.daysUntilDefault)[0] ?? null;

    const loansAtRisk = withDays.filter(
      (l) => l.daysUntilDefault != null && l.daysUntilDefault < 30
    );
    const totalPccAtRisk = loansAtRisk.reduce((s, l) => s + (l.pccPledged ?? 0), 0);

    const redirectionList = [];
    (complianceVaults || []).forEach((v) => {
      const raw = v?.payload?.vestingRedirections;
      if (!Array.isArray(raw)) return;
      raw.forEach((entry) => {
        const n = normalizeVestingRedirection(entry);
        if (n) redirectionList.push(n);
      });
    });
    const totalRedirectedAmount = redirectionList.reduce((s, r) => s + r.amount, 0);
    const hasActiveRedirections = redirectionList.length > 0;

    return {
      totalCoverage,
      nearestDefault,
      loansAtRisk,
      totalPccAtRisk,
      activeRedirections: redirectionList,
      totalRedirectedAmount,
      hasActiveRedirections,
    };
  }, [borrowedLoans, complianceVaults]);

  const insuranceFundSummary = useMemo(() => {
    const contract = insuranceFundContracts[0];
    if (!contract?.payload) {
      return {
        fundBalance: 0,
        totalCoverage: loanRiskAndVesting.totalCoverage,
        coverageRatio: null,
      };
    }
    const fundBalance = parseDecimal(contract.payload.balance);
    const totalCoverage = loanRiskAndVesting.totalCoverage;
    const coverageRatio = totalCoverage > 0 ? fundBalance / totalCoverage : null;
    return {
      fundBalance,
      totalCoverage,
      coverageRatio,
    };
  }, [insuranceFundContracts, loanRiskAndVesting.totalCoverage]);

  const insuranceFundHealthy = insuranceFundSummary.coverageRatio != null && insuranceFundSummary.coverageRatio >= 1.0;

  return {
    ...vaultData,
    insuranceFund: insuranceFundSummary,
    nearestDefault: loanRiskAndVesting.nearestDefault,
    loansAtRisk: loanRiskAndVesting.loansAtRisk,
    totalPccAtRisk: loanRiskAndVesting.totalPccAtRisk,
    activeRedirections: loanRiskAndVesting.activeRedirections,
    totalRedirectedAmount: loanRiskAndVesting.totalRedirectedAmount,
    insuranceFundHealthy,
    hasActiveRedirections: loanRiskAndVesting.hasActiveRedirections,
    isLoading: loanLoading || insuranceFundLoading,
    error: error ?? insuranceFundError,
  };
}
