import { getToken, clearToken } from './keycloakWrangler.js';

const API_BASE = '/v1';

// Resolved at init via /v1/packages + probe; no hardcoded fallback (stale after SDK rebuild).
let _packageId = null;
let _initPromise = null; // Ensures concurrent calls (e.g. React Strict Mode) wait for first init
let _initError = null;
let _initAttempt = 0;
const MAX_INIT_ATTEMPTS = 3;
let _packageResolved = false;
let _bootstrapRequired = false;

function getResolvedPackageId() {
  if (_packageId == null) {
    throw new Error('Package ID not resolved. Ensure the Helix DAR is uploaded and daml init has completed.');
  }
  return _packageId;
}

// Parse response as JSON or throw with server message (avoids "is not valid JSON" when server returns plain text)
async function parseJsonResponse(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text || res.statusText || `Request failed (${res.status})`);
  }
}

// SDK 3.4.10: Use packageId:module:entity only. The #packageName format is unreliable (dots rejected, resolution fails).
// TEMPLATES uses discovered package ID from init(). All components must use TEMPLATES.
export const TEMPLATES = {
  get VaultParameters() {
    return `${getResolvedPackageId()}:VaultParameters:VaultParameters`;
  },
  get Vault() {
    return `${getResolvedPackageId()}:Vault:Vault`;
  },
  get LoanRequest() {
    return `${getResolvedPackageId()}:LoanRequest:LoanRequest`;
  },
  get FundedVault() {
    return `${getResolvedPackageId()}:FundedVault:FundedVault`;
  },
  get UserPreferences() {
    return `${getResolvedPackageId()}:UserPreferences:UserPreferences`;
  },
  get LenderOffer() {
    return `${getResolvedPackageId()}:LenderOffer:LenderOffer`;
  }
};

// Store current user
let currentToken = null;
let currentParty = null;
let _sessionStale = false;

export const damlApi = {
  // Auth
  login: async (partyHint) => {
    // Get all parties
    const parties = await damlApi.getParties();
    console.log('Available parties:', parties);

    // Find party by displayName or identifier prefix
    const party = parties.find(p =>
      p.displayName === partyHint ||
      p.identifier.toLowerCase().startsWith(partyHint.toLowerCase())
    );

    if (!party) {
      console.error('Party not found. Available:', parties.map(p => p.displayName || p.identifier));
      throw new Error(`Party ${partyHint} not found`);
    }

    currentParty = party;
    currentToken = await getToken();
    _sessionStale = false;
    localStorage.setItem('helix_party', JSON.stringify(party));
    localStorage.setItem('helix_token', currentToken);
    return party;
  },

  logout: () => {
    currentToken = null;
    currentParty = null;
    localStorage.removeItem('helix_party');
    localStorage.removeItem('helix_token');
  },

  // Discover package ID once at startup. Call early (e.g. from App mount).
  // Strategy: (1) Fetch packages, filter system. (2) Probe each candidate with packageId:VaultParameters:VaultParameters;
  //    if probe returns 200 (with or without contracts), use that packageId. (3) Throw if none verified.
  // SDK 3.4.10: #packageName format is unreliable; use packageId:module:entity only.
  // When called concurrently (e.g. React Strict Mode), subsequent calls await the in-flight promise.
  init: async () => {
    if (_initPromise) return _initPromise;

    _initPromise = (async () => {
      _initAttempt = 0;
      while (_initAttempt < MAX_INIT_ATTEMPTS) {
        _initAttempt++;
        try {
          const bootstrapToken = await getToken();
          const authMode = (process.env.REACT_APP_AUTH_MODE || '').trim().toLowerCase();
          const knownSystemPrefixes = ['315cb567', '40f45226', 'd27a1030', 'af2bdcd4', 'cb0552de', '3f4deaf1', 'f20de1e4', '38e62746', '76bf0fd1', 'd58cf993', 'e4913527', '518032f4', '86828b98', '5921708'];

          // 1. Fetch packages and filter to candidates
          let candidates = [];
          try {
            const res = await fetch(`${API_BASE}/packages`, {
              headers: { 'Authorization': `Bearer ${bootstrapToken}` }
            });
            if (!res.ok) throw new Error(`packages returned ${res.status}`);
            const data = await parseJsonResponse(res);
            if (data.errors) throw new Error(data.errors.join(', '));
            const raw = data.result ?? data.packageIds ?? data;
            const packageIds = Array.isArray(raw)
              ? raw.map((p) => (typeof p === 'string' ? p : (p.packageId ?? p.hash ?? p.id)))
              : (Array.isArray(raw?.packageIds) ? raw.packageIds : []);
            console.log('[damlApi] All package IDs from /v1/packages:', packageIds);
            candidates = packageIds.filter((id) => {
              const s = String(id).toLowerCase();
              return s.length === 64 && /^[a-f0-9]+$/.test(s) && !knownSystemPrefixes.some((pfx) => s.startsWith(pfx));
            });
          } catch (err) {
            console.warn('[damlApi] Packages fetch failed:', err.message);
          }

          // 2. Probe each candidate with packageId:VaultParameters:VaultParameters (primary strategy)
          for (const candidateId of candidates) {
            try {
              const probeRes = await fetch(`${API_BASE}/query`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${bootstrapToken}`
                },
                body: JSON.stringify({
                  templateIds: [`${candidateId}:VaultParameters:VaultParameters`]
                })
              });
              const probeData = await parseJsonResponse(probeRes);
              if (!probeData.errors) {
                _packageId = String(candidateId);
                const fromContract = Array.isArray(probeData.result) && probeData.result.length > 0
                  ? probeData.result[0].templateId?.split(':')[0]
                  : null;
                if (fromContract) _packageId = fromContract;
                _packageResolved = true;
                console.log('[damlApi] Resolved package ID:', _packageId, '(probe query, candidate verified)');
                break;
              }
            } catch (_) {
              continue;
            }
          }

          // 3. No verified package — fail explicitly (no hardcoded fallback; stale after SDK rebuild)
          if (!_packageId) {
            _packageResolved = false;
            if (candidates.length > 0) {
              throw new Error('PackageResolutionError: package ID could not be verified. Re-run devnet_upload_dar.sh and ensure the DAR is uploaded.');
            } else {
              throw new Error('PackageResolutionError: no Helix package found on ledger. Upload the DAR first with scripts/devnet_upload_dar.sh.');
            }
          }

          console.log('[damlApi] Template format: packageId:module:entity');
          console.log('[damlApi] Resolved template IDs:', {
            VaultParameters: `${_packageId}:VaultParameters:VaultParameters`,
            Vault: `${_packageId}:Vault:Vault`
          });

          // Validate stored session before restoreSession() runs (App.jsx calls it after init)
          const storedToken = localStorage.getItem('helix_token');
          const storedParty = localStorage.getItem('helix_party');
          if (storedToken && storedParty) {
            try {
              const probeRes = await fetch(`${API_BASE}/query`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${storedToken}`
                },
                body: JSON.stringify({ templateIds: [`${getResolvedPackageId()}:VaultParameters:VaultParameters`] })
              });
              if (probeRes.status === 401) {
                _sessionStale = true;
                clearToken();
                damlApi.logout();
              } else {
                const probeData = await parseJsonResponse(probeRes);
                if (probeData.errors && probeData.errors.some(e => String(e).toLowerCase().includes('auth'))) {
                  _sessionStale = true;
                  clearToken();
                  damlApi.logout();
                }
              }
            } catch (_) {
              // Probe failed; leave session intact (network error vs auth error)
            }
          }

          // Bootstrap health check: VaultParameters must exist for protocol to work
          try {
            const bootstrapToken = await getToken();
            const bsRes = await fetch(`${API_BASE}/query`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${bootstrapToken}`
              },
              body: JSON.stringify({
                templateIds: [`${getResolvedPackageId()}:VaultParameters:VaultParameters`]
              })
            });
            const bsData = await parseJsonResponse(bsRes);
            const contracts = Array.isArray(bsData.result) ? bsData.result : [];
            _bootstrapRequired = contracts.length === 0;
            if (_bootstrapRequired) {
              console.warn('[damlApi] No VaultParameters contract found — protocol not bootstrapped. Run init-devnet.sh.');
            }
          } catch (err) {
            console.warn('[damlApi] Bootstrap health check failed (network?):', err.message);
            // Do not set _bootstrapRequired on network error — ambiguous state
          }

          _initError = null;
          _initAttempt = 0;
          return getResolvedPackageId();
        } catch (err) {
          console.warn(`[damlApi] init() attempt ${_initAttempt} failed:`, err.message);
          if (_initAttempt >= MAX_INIT_ATTEMPTS) {
            _initError = err;
            _initPromise = null;
            throw new Error(`init() failed after ${MAX_INIT_ATTEMPTS} attempts: ${err.message}`);
          }
          await new Promise(r => setTimeout(r, 1000 * Math.pow(2, _initAttempt - 1)));
        }
      }
    })();

    return _initPromise;
  },

  getParties: async () => {
    const token = await getToken();
    const res = await fetch(`${API_BASE}/parties`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await parseJsonResponse(res);
    if (data.errors) {
      console.error('getParties error:', data.errors);
      return [];
    }
    // Normalize: Canton may return result[], partyDetails[], or { party, ... }[]
    const raw = data.result ?? data.partyDetails ?? data.parties ?? [];
    const list = Array.isArray(raw) ? raw : [];
    return list.map(p => ({
      identifier: p.identifier ?? p.party ?? String(p),
      displayName: p.displayName ?? p.localMetadata?.annotations?.displayName ?? null
    })).filter(p => p.identifier);
  },

  // Restore session
  restoreSession: () => {
    const party = localStorage.getItem('helix_party');
    const token = localStorage.getItem('helix_token');
    if (party && token) {
      currentParty = JSON.parse(party);
      currentToken = token;
      return currentParty;
    }
    return null;
  },

  getCurrentParty: () => currentParty,
  isSessionStale: () => _sessionStale,
  getInitError: () => _initError,
  isPackageResolved: () => _packageResolved,
  isBootstrapRequired: () => _bootstrapRequired,

  // Query contracts
  query: async (templateId) => {
    const token = currentToken || localStorage.getItem('helix_token');
    if (typeof token !== 'string' || token.length === 0) {
      throw new Error('Not authenticated');
    }
    const res = await fetch(`${API_BASE}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ templateIds: [templateId] })
    });
    if (res.status === 401) {
      _sessionStale = true;
      clearToken();
      damlApi.logout();
      throw new Error('Session expired');
    }
    const data = await parseJsonResponse(res);
    if (data.errors) throw new Error(data.errors.join(', '));
    return data.result || [];
  },

  // Exercise choice
  exercise: async (templateId, contractId, choice, argument) => {
    const token = currentToken || localStorage.getItem('helix_token');
    if (typeof token !== 'string' || token.length === 0) {
      throw new Error('Not authenticated');
    }
    const res = await fetch(`${API_BASE}/exercise`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ templateId, contractId, choice, argument })
    });
    if (res.status === 401) {
      _sessionStale = true;
      clearToken();
      damlApi.logout();
      throw new Error('Session expired');
    }
    const data = await parseJsonResponse(res);
    if (data.errors) throw new Error(data.errors.join(', '));
    return data.result;
  },

  queryLoanRequests: async () => {
    return damlApi.query(TEMPLATES.LoanRequest);
  },

  queryFundedVaults: async () => {
    return damlApi.query(TEMPLATES.FundedVault);
  },

  queryUserPreferences: async (partyId) => {
    const all = await damlApi.query(TEMPLATES.UserPreferences);
    return all.filter((c) => c.payload.party === partyId);
  },

  createLoanRequest: async (vaultParamsCid, args) => {
    return damlApi.exercise(TEMPLATES.VaultParameters, vaultParamsCid, 'CreateLoanRequest', args);
  },

  // @deprecated — use damlApiVaultWrappers instead
  fundLoanRequest: async (loanRequestCid, args) => {
    const { fundLoanRequest: fn } = await import('./damlApiVaultWrappers');
    return fn(loanRequestCid, args);
  },

  // @deprecated — use damlApiVaultWrappers instead
  repayFundedVault: async (fundedVaultCid, args) => {
    const { repayFundedVault: fn } = await import('./damlApiVaultWrappers');
    return fn(fundedVaultCid, args);
  },

  // @deprecated — use damlApiVaultWrappers instead
  liquidateFundedVault: async (fundedVaultCid, args) => {
    const { liquidateFundedVault: fn } = await import('./damlApiVaultWrappers');
    return fn(fundedVaultCid, args);
  },

  // @deprecated — use damlApiVaultWrappers instead
  accrueInterest: async (fundedVaultCid) => {
    const { accrueInterest: fn } = await import('./damlApiVaultWrappers');
    return fn(fundedVaultCid);
  },

  setUserRole: async (userPrefsCid, newRole) => {
    return damlApi.exercise(TEMPLATES.UserPreferences, userPrefsCid, 'SetRole', { newRole });
  },

  addPanel: async (userPrefsCid, panelId, position) => {
    return damlApi.exercise(TEMPLATES.UserPreferences, userPrefsCid, 'AddPanel', {
      panelId,
      position: position ?? null
    });
  },

  removePanel: async (userPrefsCid, panelId) => {
    return damlApi.exercise(TEMPLATES.UserPreferences, userPrefsCid, 'RemovePanel', { panelId });
  },

  setPanels: async (userPrefsCid, newPanels) => {
    return damlApi.exercise(TEMPLATES.UserPreferences, userPrefsCid, 'SetPanels', { newPanels });
  },

  exerciseCreateUserPreferences: async (vaultParamsCid, party, role, panels) => {
    return damlApi.exercise(TEMPLATES.VaultParameters, vaultParamsCid, 'CreateUserPreferences', {
      owner: party,
      role,
      panels,
    });
  },

  createLenderOffer: async (vaultParamsCid, args) => {
    return damlApi.exercise(
      TEMPLATES.VaultParameters, vaultParamsCid, 'CreateLenderOffer', args
    );
  },

  acceptLenderOffer: async (lenderOfferCid, args) => {
    return damlApi.exercise(
      TEMPLATES.LenderOffer, lenderOfferCid, 'AcceptOffer', args
    );
  },
};
