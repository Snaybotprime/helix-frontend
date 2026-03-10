/**
 * Pure math utilities for Helix frontend. Parity with useTickerData, usePortfolioData, useRiskData.
 * No React, no side effects.
 */

const MS_PER_YEAR = 365.25 * 24 * 60 * 60 * 1000;

export function yearsElapsed(startTime, endTime) {
  return (endTime - startTime) / MS_PER_YEAR;
}

export function getAccruedDebt(principal, annualRate, startTime, endTime) {
  if (principal <= 0) return 0;
  const years = yearsElapsed(startTime, endTime);
  return principal * Math.pow(1 + annualRate, years);
}

export function calculateHealthFactor(collateralValue, debtAmount, liquidationThreshold) {
  if (debtAmount <= 0 || liquidationThreshold <= 0) return 100;
  return (collateralValue * 100) / (debtAmount * liquidationThreshold);
}
