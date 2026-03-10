/**
 * Shared asset identifiers and amount helpers for frontend forms.
 * Pure utilities only: no React, no side effects.
 */

export const ASSETS = {
  CC: 'CC',
  USDC: 'USDC',
};

// Default CC price fallback when oracle/config not available (e.g. DevNet).
const envPrice = process.env.REACT_APP_CC_PRICE;
const parsed = envPrice != null && envPrice !== '' ? parseFloat(envPrice) : NaN;
export const DEFAULT_CC_PRICE = Number.isFinite(parsed) ? parsed : 0.1676;

// Parse user input (string or number) to a number safe for Daml Decimal fields.
// Returns 0 for invalid, empty, non-finite, or non-positive input.
export function toDecimal(value) {
  if (value === null || value === undefined) return 0;

  if (typeof value === 'string') {
    const normalized = value.trim().replace(/,/g, '');
    if (!normalized) return 0;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  return 0;
}

// Format a numeric value as a fixed decimal string for display.
export function fromDecimal(value, decimals = 2) {
  let numericValue = 0;

  if (typeof value === 'string') {
    const normalized = value.trim().replace(/,/g, '');
    numericValue = normalized ? Number(normalized) : 0;
  } else if (typeof value === 'number') {
    numericValue = value;
  }

  if (!Number.isFinite(numericValue)) numericValue = 0;

  const places = Number.isInteger(decimals) && decimals >= 0 ? decimals : 2;
  return numericValue.toFixed(places);
}

// Validate a positive finite amount with optional bounds.
// Returns { valid: boolean, error: string | null }.
export function validateAmount(value, { min = 0, max = Infinity, label = 'Amount' } = {}) {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
    return { valid: false, error: `${label} is required` };
  }

  const amount = toDecimal(value);
  if (amount <= 0) {
    return { valid: false, error: `${label} must be positive` };
  }

  const minValue = Number.isFinite(Number(min)) ? Number(min) : 0;
  const maxValue = Number.isFinite(Number(max)) ? Number(max) : Infinity;

  if (amount < minValue) {
    return { valid: false, error: `${label} must be at least ${minValue}` };
  }

  if (amount > maxValue) {
    return { valid: false, error: `${label} exceeds maximum of ${maxValue}` };
  }

  return { valid: true, error: null };
}
