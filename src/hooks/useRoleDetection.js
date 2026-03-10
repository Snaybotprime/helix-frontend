import { useState, useEffect, useCallback } from 'react';
const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../services/damlApiV2.js')
  : require('../services/damlApi.js');

const POLL_INTERVAL_MS = 30000;

function normalize(value) {
  return String(value ?? '').trim().toLowerCase();
}

function extractPartyKeys(currentParty) {
  return [currentParty?.identifier, currentParty?.displayName]
    .map(normalize)
    .filter(Boolean);
}

function partyMatches(candidateParty, currentParty) {
  const candidate = normalize(candidateParty);
  if (!candidate) return false;

  const keys = extractPartyKeys(currentParty);
  return keys.some((key) => (
    candidate === key ||
    candidate.startsWith(`${key}::`) ||
    key.startsWith(`${candidate}::`)
  ));
}

function getContractPayload(contract) {
  return contract?.payload ?? contract ?? {};
}

function getContractId(contract) {
  return contract?.contractId ?? contract?.contract?.contractId ?? null;
}

function inferRoleFromContracts(currentParty, loanRequests, fundedVaults) {
  const borrowerInRequests = loanRequests.some((contract) => {
    const payload = getContractPayload(contract);
    return partyMatches(payload.borrower, currentParty);
  });

  const borrowerInFundedVaults = fundedVaults.some((contract) => {
    const payload = getContractPayload(contract);
    return partyMatches(payload.borrower, currentParty);
  });

  if (borrowerInRequests || borrowerInFundedVaults) return 'borrower';

  const lenderInRequests = loanRequests.some((contract) => {
    const payload = getContractPayload(contract);
    return Array.isArray(payload.lenders) && payload.lenders.some((p) => partyMatches(p, currentParty));
  });

  const lenderInFundedVaults = fundedVaults.some((contract) => {
    const payload = getContractPayload(contract);
    if (Array.isArray(payload.lenders)) {
      return payload.lenders.some((p) => partyMatches(p, currentParty));
    }
    return partyMatches(payload.lender, currentParty);
  });

  if (lenderInRequests || lenderInFundedVaults) return 'lender';

  return 'borrower';
}

export function useRoleDetection() {
  const [role, setRoleState] = useState('borrower');
  const [activePanels, setActivePanels] = useState([]);
  const [userPrefsCid, setUserPrefsCid] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const syncPreferences = useCallback(async () => {
    try {
      const currentParty = damlApi.getCurrentParty();
      if (!currentParty) {
        throw new Error('Not authenticated');
      }

      // TODO(M5): Implement in damlApi service layer.
      const queryUserPreferences = damlApi.queryUserPreferences;
      const queryLoanRequests = damlApi.queryLoanRequests;
      const queryFundedVaults = damlApi.queryFundedVaults;
      const exerciseCreateUserPreferences = damlApi.exerciseCreateUserPreferences;

      if (typeof queryUserPreferences !== 'function') {
        throw new Error('damlApi.queryUserPreferences is not available yet');
      }

      const prefsContracts = await queryUserPreferences(currentParty.identifier);
      const existingPref = Array.isArray(prefsContracts) && prefsContracts.length > 0
        ? prefsContracts[0]
        : null;

      if (existingPref) {
        const payload = getContractPayload(existingPref);
        const nextRole = typeof payload.role === 'string' ? payload.role : 'borrower';
        const nextPanels = Array.isArray(payload.activePanels)
          ? payload.activePanels
          : [];

        setRoleState(nextRole);
        setActivePanels(nextPanels);
        setUserPrefsCid(getContractId(existingPref));
        setError(null);
        return;
      }

      setNeedsOnboarding(true);
      setLoading(false);
      return;
    } catch (err) {
      setError(err?.message ?? 'Failed to detect role');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const runSync = async () => {
      await syncPreferences();
      if (cancelled) return;
    };

    runSync();
    const interval = setInterval(runSync, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [syncPreferences]);

  const confirmRole = useCallback((role) => {
    setNeedsOnboarding(false);
    syncPreferences();
  }, [syncPreferences]);

  const setRole = useCallback(async (newRole) => {
    try {
      // TODO(M5): Implement in damlApi service layer.
      const setUserRole = damlApi.setUserRole;
      if (typeof setUserRole !== 'function') {
        throw new Error('damlApi.setUserRole is not available yet');
      }
      if (!userPrefsCid) {
        throw new Error('No UserPreferences contract found');
      }

      const result = await setUserRole(userPrefsCid, newRole);
      const nextCid = typeof result === 'string'
        ? result
        : getContractId(result);

      setRoleState(newRole);
      setUserPrefsCid(nextCid ?? userPrefsCid);
      setError(null);
    } catch (err) {
      setError(err?.message ?? 'Failed to set role');
    }
  }, [userPrefsCid]);

  return { role, activePanels, userPrefsCid, setRole, loading, error, needsOnboarding, confirmRole };
}
