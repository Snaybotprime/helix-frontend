import { getToken, clearToken, loginUser } from './keycloakWrangler.js';

const API_BASE = '/v2';

const DEFAULT_PACKAGE_NAME = 'helix-mongolian-winter';
const MAX_INIT_ATTEMPTS = 3;
const KNOWN_SYSTEM_PREFIXES = [
  '315cb567',
  '40f45226',
  'd27a1030',
  'af2bdcd4',
  'cb0552de',
  '3f4deaf1',
  'f20de1e4',
  '38e62746',
  '76bf0fd1',
  'd58cf993',
  'e4913527',
  '518032f4',
  '86828b98',
  '5921708',
];

// Resolved at init via v2 preferred-packages with packages+probe fallback.
let _packageId = null;
let _initPromise = null;
let _initError = null;
let _initAttempt = 0;
let _packageResolved = false;
let _bootstrapRequired = false;

// Session state mirrors v1 service shape for drop-in compatibility.
let currentToken = null;
let currentParty = null;
let _sessionStale = false;
let _userCredentials = null;
let _silentRefreshPromise = null;
let _participantNamespaceWarningShown = false;

function decodeBase64Url(value) {
  const base64 = String(value)
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(String(value).length / 4) * 4, '=');

  if (typeof atob === 'function') {
    return atob(base64);
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(base64, 'base64').toString('utf-8');
  }

  throw new Error('No base64 decoder available');
}

function getTokenExpiryEpochSeconds(token) {
  if (typeof token !== 'string' || token.length === 0) return null;

  try {
    const parts = token.split('.');
    if (parts.length < 2 || parts[1].length === 0) {
      return null;
    }

    const payload = JSON.parse(decodeBase64Url(parts[1]));
    const exp = Number(payload?.exp);
    return Number.isFinite(exp) && exp > 0 ? exp : null;
  } catch (err) {
    console.warn('[damlApiV2] Failed to decode JWT expiry:', err);
    return null;
  }
}

async function silentlyRefreshUserToken() {
  if (_silentRefreshPromise) {
    return _silentRefreshPromise;
  }

  if (!_userCredentials?.username || !_userCredentials?.password) {
    console.warn('[damlApiV2] Token expired but no stored credentials are available; returning stale token.');
    return currentToken;
  }

  console.info('[damlApiV2] Token expired, refreshing silently...');

  _silentRefreshPromise = (async () => {
    const { access_token: refreshedToken } = await loginUser(_userCredentials.username, _userCredentials.password);
    currentToken = refreshedToken;
    localStorage.setItem('helix_token', refreshedToken);
    return refreshedToken;
  })().finally(() => {
    _silentRefreshPromise = null;
  });

  return _silentRefreshPromise;
}

async function getFreshToken() {
  if (currentToken && typeof currentToken === 'string' && currentToken.length > 0) {
    if (_userCredentials?.username && _userCredentials?.password) {
      const exp = getTokenExpiryEpochSeconds(currentToken);
      if (exp != null) {
        const secondsRemaining = exp - (Date.now() / 1000);
        if (secondsRemaining < 30) {
          return silentlyRefreshUserToken();
        }
      }
    }
    return currentToken;
  }
  const token = await getToken();
  currentToken = token;
  localStorage.setItem('helix_token', token);
  return token;
}

function getEnvTrimmed(key) {
  const value = process.env[key];
  return typeof value === 'string' ? value.trim() : '';
}

function getConfiguredPackageName() {
  return getEnvTrimmed('REACT_APP_HELIX_PACKAGE_NAME') || DEFAULT_PACKAGE_NAME;
}

function getConfiguredParticipantNamespace() {
  const namespace = getEnvTrimmed('REACT_APP_PARTICIPANT_NAMESPACE');

  if (namespace.length === 0 && !_participantNamespaceWarningShown) {
    console.warn('[damlApiV2] REACT_APP_PARTICIPANT_NAMESPACE is not set; returning unfiltered party list.');
    _participantNamespaceWarningShown = true;
  }

  return namespace;
}

function isHexPackageId(value) {
  const s = String(value || '').toLowerCase();
  return s.length === 64 && /^[a-f0-9]+$/.test(s);
}

function getResolvedPackageId() {
  if (_packageId == null) {
    throw new Error('Package ID not resolved. Ensure the Helix DAR is uploaded and daml init has completed.');
  }
  return _packageId;
}

// Parse response as JSON or throw with server message (avoids noisy parse failures on text responses).
async function parseJsonResponse(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text || res.statusText || `Request failed (${res.status})`);
  }
}

function normalizeErrors(data) {
  const errors = data?.errors;
  if (!errors) return [];
  const asArray = Array.isArray(errors) ? errors : [errors];
  return asArray.map((err) => {
    if (typeof err === 'string') return err;
    if (typeof err?.message === 'string') return err.message;
    return JSON.stringify(err);
  });
}

function hasAuthError(data) {
  const errors = normalizeErrors(data);
  return errors.some((e) => String(e).toLowerCase().includes('auth'));
}

function throwIfErrors(data) {
  const errors = normalizeErrors(data);
  if (errors.length > 0) throw new Error(errors.join(', '));
}

function normalizeArrayResult(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.result)) return data.result;
  if (Array.isArray(data?.contracts)) return data.contracts;
  if (Array.isArray(data?.activeContracts)) return data.activeContracts;
  if (Array.isArray(data?.partyDetails)) return data.partyDetails;
  if (Array.isArray(data?.parties)) return data.parties;
  if (Array.isArray(data?.packageIds)) return data.packageIds;
  return [];
}

function makeCommandId() {
  return `helix-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function extractPreferredPackageId(data) {
  const candidates = [];
  const pushCandidate = (value) => {
    if (!value) return;
    if (typeof value === 'string') {
      if (isHexPackageId(value)) candidates.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(pushCandidate);
      return;
    }
    if (typeof value === 'object') {
      pushCandidate(value.packageId);
      pushCandidate(value.preferredPackageId);
      pushCandidate(value.id);
      pushCandidate(value.hash);
      Object.values(value).forEach(pushCandidate);
    }
  };

  pushCandidate(data?.preferredPackageIds);
  pushCandidate(data?.packageIds);
  pushCandidate(data?.result?.preferredPackageIds);
  pushCandidate(data?.result?.packageIds);
  pushCandidate(data?.result);
  pushCandidate(data);

  return candidates.find(isHexPackageId) ?? null;
}

function extractValue(val) {
  if (val == null || typeof val !== 'object') return val;
  if (val.party !== undefined) return val.party;
  if (val.decimal !== undefined) return val.decimal;
  if (val.text !== undefined) return val.text;
  if (val.timestamp !== undefined) return val.timestamp;
  if (val.int64 !== undefined) return val.int64;
  if (val.bool !== undefined) return val.bool;
  if (val.contract_id !== undefined) return val.contract_id;
  if (Array.isArray(val.list)) return val.list.map(extractValue);
  if (val.optional) {
    const opt = val.optional;
    if (opt.Some !== undefined) return extractValue(opt.Some);
    return null;
  }
  if (val.record?.fields) return flattenRecord(val.record);
  if (val.variant) return { constructor: val.variant.constructor, value: extractValue(val.variant.value) };
  return val;
}

function flattenRecord(createArguments) {
  if (!createArguments || typeof createArguments !== 'object') return {};
  const fields = createArguments.fields;
  if (!Array.isArray(fields)) return createArguments; // v1-style flat object
  const out = {};
  for (const f of fields) {
    if (f?.label != null) out[f.label] = extractValue(f.value);
  }
  return out;
}

function getTemplateQualifiedName(templateId) {
  if (!templateId) return null;
  // Canton v2 API can return templateId as { packageId, moduleName, entityName }
  if (typeof templateId === 'object' && templateId !== null &&
      'moduleName' in templateId && 'entityName' in templateId) {
    return `${templateId.moduleName}:${templateId.entityName}`;
  }
  if (typeof templateId !== 'string') return null;
  const parts = String(templateId).split(':');
  if (parts.length >= 3) return parts[parts.length - 2] + ':' + parts[parts.length - 1];
  if (parts.length === 2) return templateId;
  return null;
}

function getPackageIdFromTemplateId(templateId) {
  if (!templateId) return null;
  if (typeof templateId === 'object' && templateId !== null && 'packageId' in templateId) {
    const pkg = templateId.packageId;
    return typeof pkg === 'string' ? pkg.trim() : null;
  }
  if (typeof templateId === 'string') {
    const parts = String(templateId).split(':');
    return parts.length > 0 ? parts[0] : null;
  }
  return null;
}

function normalizeActiveContractsResponse(data, expectedTemplateId) {
  const rows = normalizeArrayResult(data);
  const normalized = rows
    .map((row) => {
      const createdEvent =
        row?.contractEntry?.JsActiveContract?.createdEvent ??
        row?.JsActiveContract?.createdEvent ??
        row?.createdEvent ??
        null;
      if (!createdEvent) return null;
      const contractId = createdEvent.contractId ?? null;
      if (!contractId) return null;
      const createArg = createdEvent.createArgument ?? createdEvent.createArguments;
      const payload = flattenRecord(createArg) ?? {};
      return {
        contractId,
        templateId: createdEvent.templateId ?? null,
        payload,
      };
    })
    .filter(Boolean);

  if (expectedTemplateId) {
    const expectedQualified = getTemplateQualifiedName(expectedTemplateId);
    const resolvedPkg = getResolvedPackageId();
    const filtered = normalized.filter((c) => {
      const qualName = getTemplateQualifiedName(c.templateId);
      const contractPkg = getPackageIdFromTemplateId(c.templateId);
      if (qualName !== expectedQualified) return false;
      // Accept contracts from any Helix package ID (Canton upgrade mapping returns
      // V2 contracts under both original and upgraded package IDs).
      if (contractPkg == null) return false;
      const pkg = contractPkg.toLowerCase();
      return pkg === resolvedPkg.toLowerCase() || !KNOWN_SYSTEM_PREFIXES.some((pfx) => pkg.startsWith(pfx));
    });
    return filtered;
  }
  return normalized;
}

function makeActiveContractsBody(partyId, templateId, offset) {
  return {
    filter: {
      filtersByParty: {
        [partyId]: {
          templateIds: [
            {
              packageIdSelectionAlgorithm: 'packageIdFromContractArguments',
              templateId,
            },
          ],
        },
      },
    },
    verbose: true,
    activeAtOffset: offset,
  };
}

function parsePartyIdentifier(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') return raw;
  if (typeof raw?.identifier === 'string') return raw.identifier;
  if (typeof raw?.party === 'string') return raw.party;
  return null;
}

/** Canton v2 expects Party as plain string; normalize object { identifier, displayName } to string. */
function normalizePartyValue(value) {
  if (value == null) return value;
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && typeof value.identifier === 'string') return value.identifier;
  if (typeof value === 'object' && typeof value.party === 'string') return value.party;
  return value;
}

function getPartyFromStorage() {
  const stored = localStorage.getItem('helix_party');
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch {
    return null;
  }
}

function handleUnauthorized() {
  _sessionStale = true;
  clearToken();
  damlApi.logout();
}

async function getLedgerEndOffset(token) {
  const res = await fetch(`${API_BASE}/state/ledger-end`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`ledger-end returned ${res.status}`);
  const data = await parseJsonResponse(res);
  throwIfErrors(data);
  const offset = data?.offset ?? data?.result?.offset ?? null;
  if (offset == null || String(offset).length === 0) {
    throw new Error('Ledger end offset unavailable');
  }
  return offset;
}

/**
 * v2 active contracts adapter.
 * Endpoint: POST /v2/state/active-contracts
 * Response shape path used: contractEntry.JsActiveContract.createdEvent
 * Output normalized to v1-compatible shape: { contractId, templateId, payload }
 */
async function queryActiveContracts(token, partyId, templateId) {
  const offset = await getLedgerEndOffset(token);
  const body = makeActiveContractsBody(partyId, templateId, offset);
  const res = await fetch(`${API_BASE}/state/active-contracts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await parseJsonResponse(res);
  return { res, data };
}

async function resolveBootstrapParty(token) {
  const envParty = getEnvTrimmed('REACT_APP_OPERATOR_PARTY');
  if (envParty) return envParty;

  const res = await fetch(`${API_BASE}/parties/participant-id`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`participant-id returned ${res.status}`);
  const data = await parseJsonResponse(res);
  throwIfErrors(data);

  const rawParticipantId =
    data?.participantId ??
    data?.result?.participantId ??
    data?.result?.participant_id ??
    (typeof data?.result === 'string' ? data.result : null) ??
    null;

  if (!rawParticipantId) {
    throw new Error('Unable to derive participant ID for preferred-packages bootstrap');
  }

  const participantId = String(rawParticipantId).trim();
  const suffix = participantId.includes('::') ? participantId.split('::').pop() : participantId;
  if (!suffix) {
    throw new Error('Invalid participant ID response');
  }
  return `helix-validator-1::${suffix}`;
}

async function resolvePackageIdViaPreferredPackages(token, bootstrapParty) {
  const packageName = getConfiguredPackageName();
  const res = await fetch(`${API_BASE}/interactive-submission/preferred-packages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      packageVettingRequirements: [{ packageName }],
      parties: [bootstrapParty],
    }),
  });
  if (!res.ok) {
    throw new Error(`preferred-packages returned ${res.status}`);
  }
  const data = await parseJsonResponse(res);
  throwIfErrors(data);
  const packageId = extractPreferredPackageId(data);
  if (!packageId) {
    throw new Error(`No preferred package ID returned for packageName=${packageName}`);
  }
  return packageId;
}

async function resolvePackageIdViaPackagesProbe(token, bootstrapParty) {
  const res = await fetch(`${API_BASE}/packages`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`packages returned ${res.status}`);
  const data = await parseJsonResponse(res);
  throwIfErrors(data);

  const raw = normalizeArrayResult(data);
  const packageIds = raw
    .map((item) => (typeof item === 'string' ? item : (item?.packageId ?? item?.hash ?? item?.id)))
    .filter(Boolean)
    .map(String);

  const candidates = packageIds.filter((id) => {
    const s = id.toLowerCase();
    return isHexPackageId(s) && !KNOWN_SYSTEM_PREFIXES.some((pfx) => s.startsWith(pfx));
  });

  for (const candidateId of candidates) {
    try {
      const templateId = `${candidateId}:V2VaultFactory:V2VaultFactory`;
      const probe = await queryActiveContracts(token, bootstrapParty, templateId);
      if (probe.res.ok) {
        throwIfErrors(probe.data);
        const normalized = normalizeActiveContractsResponse(probe.data, templateId);
        if (normalized.length > 0 && normalized[0].templateId) {
          const fromContract = String(normalized[0].templateId).split(':')[0];
          if (isHexPackageId(fromContract)) return fromContract;
        }
        return candidateId;
      }
    } catch (_) {
      continue;
    }
  }

  if (candidates.length > 0) {
    throw new Error('PackageResolutionError: package ID could not be verified. Re-run devnet_upload_dar.sh and ensure the DAR is uploaded.');
  }
  throw new Error('PackageResolutionError: no Helix package found on ledger. Upload the DAR first with scripts/devnet_upload_dar.sh.');
}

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
  },
  // ── V2 Product Layer ──
  get ComplianceVault() {
    return `${getResolvedPackageId()}:ComplianceVault:ComplianceVault`;
  },
  get YieldVault() {
    return `${getResolvedPackageId()}:YieldVault:YieldVault`;
  },
  get VestingSchedule() {
    return `${getResolvedPackageId()}:VestingSchedule:VestingSchedule`;
  },
  get CIP0105Config() {
    return `${getResolvedPackageId()}:CIP0105Config:CIP0105Config`;
  },
  get PCCToken() {
    return `${getResolvedPackageId()}:PCCToken:PCCToken`;
  },
  get AdapterRegistry() {
    return `${getResolvedPackageId()}:AdapterRegistry:AdapterRegistry`;
  },
  get YieldAdapter() {
    return `${getResolvedPackageId()}:YieldAdapter:YieldAdapter`;
  },
  get V2VaultFactory() {
    return `${getResolvedPackageId()}:V2VaultFactory:V2VaultFactory`;
  },
};

export const damlApi = {
  // Auth
  login: async (partyHint) => {
    const parties = await damlApi.getParties();

    const party = parties.find(
      (p) => p.displayName === partyHint || p.identifier.toLowerCase().startsWith(String(partyHint).toLowerCase()),
    );

    if (!party) {
      console.error('Party not found. Available:', parties.map((p) => p.displayName || p.identifier));
      throw new Error(`Party ${partyHint} not found`);
    }

    currentParty = party;
    _userCredentials = null;
    _silentRefreshPromise = null;
    currentToken = await getToken();
    _sessionStale = false;
    localStorage.setItem('helix_party', JSON.stringify(party));
    localStorage.setItem('helix_token', currentToken);
    return party;
  },

  loginDirect: async (partyIdentifier) => {
    const user = {
      identifier: partyIdentifier,
      displayName: partyIdentifier.split('::')[0] || null,
    };
    currentParty = user;
    _userCredentials = null;
    _silentRefreshPromise = null;
    currentToken = await getToken();
    _sessionStale = false;
    localStorage.setItem('helix_party', JSON.stringify(user));
    localStorage.setItem('helix_token', currentToken);
    return user;
  },

  loginWithCredentials: async (username, password) => {
    const { access_token: userAccessToken } = await loginUser(username, password);
    const serviceToken = await getToken();

    const rightsRes = await fetch(`${API_BASE}/users/${encodeURIComponent(username)}/rights`, {
      headers: { Authorization: `Bearer ${serviceToken}` },
    });
    const rightsData = await parseJsonResponse(rightsRes);
    if (!rightsRes.ok) {
      throw new Error(rightsData?.message ?? rightsData?.errors?.[0] ?? `Rights request failed (${rightsRes.status})`);
    }

    const rights = Array.isArray(rightsData?.rights) ? rightsData.rights : [];
    let partyStr = null;
    for (const r of rights) {
      const kind = r?.kind ?? r;
      const canActAs = kind?.CanActAs ?? kind?.canActAs;
      const value = canActAs?.value ?? canActAs;
      const p = value?.party ?? value;
      if (typeof p === 'string' && p.length > 0) {
        partyStr = p;
        break;
      }
    }
    if (!partyStr) {
      throw new Error('No CanActAs party found in user rights');
    }

    const partyObj = {
      identifier: partyStr,
      displayName: username || partyStr.split('::')[0] || null,
    };
    _userCredentials = { username, password };
    _silentRefreshPromise = null;
    currentToken = userAccessToken;
    _sessionStale = false;
    localStorage.setItem('helix_token', userAccessToken);
    currentParty = partyObj;
    localStorage.setItem('helix_party', JSON.stringify(partyObj));

    return { token: userAccessToken, party: partyStr };
  },

  logout: () => {
    currentToken = null;
    currentParty = null;
    _userCredentials = null;
    _silentRefreshPromise = null;
    localStorage.removeItem('helix_party');
    localStorage.removeItem('helix_token');
  },

  /**
   * Discover package ID once at startup.
   * Primary: v2 preferred-packages by package name.
   * Fallback: v2 packages + active-contracts probe.
   */
  init: async () => {
    if (_initPromise) return _initPromise;

    _initPromise = (async () => {
      _initAttempt = 0;

      while (_initAttempt < MAX_INIT_ATTEMPTS) {
        _initAttempt++;
        try {
          let resolvedPackageId = null;
          const envPackageId = getEnvTrimmed('REACT_APP_HELIX_PACKAGE_ID');
          if (envPackageId && isHexPackageId(envPackageId)) {
            resolvedPackageId = envPackageId;
          }

          if (!resolvedPackageId) {
            const bootstrapToken = await getToken();
            const bootstrapParty = await resolveBootstrapParty(bootstrapToken);
            try {
              resolvedPackageId = await resolvePackageIdViaPreferredPackages(bootstrapToken, bootstrapParty);
            } catch (err) {
              console.warn('[damlApiV2] preferred-packages resolution failed:', err.message);
            }

            if (!resolvedPackageId) {
              resolvedPackageId = await resolvePackageIdViaPackagesProbe(bootstrapToken, bootstrapParty);
            }
          }

          _packageId = resolvedPackageId;
          _packageResolved = true;

          // Validate stored session before restoreSession() runs (App.jsx calls it after init)
          const storedToken = localStorage.getItem('helix_token');
          const storedPartyObj = getPartyFromStorage();
          const storedPartyId = parsePartyIdentifier(storedPartyObj);
          let runStoredSessionProbe = !!(storedToken && storedPartyId);
          if (storedToken && runStoredSessionProbe) {
            const exp = getTokenExpiryEpochSeconds(storedToken);
            const nowSec = Date.now() / 1000;
            if (exp == null || exp - nowSec < 30) {
              localStorage.removeItem('helix_token');
              localStorage.removeItem('helix_party');
              runStoredSessionProbe = false;
            }
          }
          if (runStoredSessionProbe) {
            try {
              const probe = await queryActiveContracts(
                storedToken,
                storedPartyId,
                `${getResolvedPackageId()}:V2VaultFactory:V2VaultFactory`,
              );
              if (probe.res.status === 401) {
                handleUnauthorized();
              } else if (hasAuthError(probe.data)) {
                handleUnauthorized();
              }
            } catch (_) {
              // Probe failed; keep session unless explicit auth failure.
            }
          }

          // Bootstrap health check: VaultParameters should exist after setup.
          try {
            const bsToken = await getToken();
            const bsParty = await resolveBootstrapParty(bsToken);
            const bsQuery = await queryActiveContracts(
              bsToken,
              bsParty,
              `${getResolvedPackageId()}:V2VaultFactory:V2VaultFactory`,
            );
            throwIfErrors(bsQuery.data);
            const contracts = normalizeActiveContractsResponse(
              bsQuery.data,
              `${getResolvedPackageId()}:V2VaultFactory:V2VaultFactory`
            );
            _bootstrapRequired = contracts.length === 0;
            if (_bootstrapRequired) {
              console.warn('[damlApiV2] No V2VaultFactory contract found — protocol not bootstrapped. Run init-devnet.sh or bootstrap V2 contracts.');
            }
          } catch (err) {
            console.warn('[damlApiV2] Bootstrap health check failed (network?):', err.message);
            // Leave previous _bootstrapRequired state unchanged on ambiguous failures.
          }

          _initError = null;
          _initAttempt = 0;
          return getResolvedPackageId();
        } catch (err) {
          console.warn(`[damlApiV2] init() attempt ${_initAttempt} failed:`, err.message);
          if (_initAttempt >= MAX_INIT_ATTEMPTS) {
            _initError = err;
            _initPromise = null;
            throw new Error(`init() failed after ${MAX_INIT_ATTEMPTS} attempts: ${err.message}`);
          }
          await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, _initAttempt - 1)));
        }
      }
    })();

    return _initPromise;
  },

  getParties: async () => {
    const token = await getToken();
    const res = await fetch(`${API_BASE}/parties`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonResponse(res);
    if (normalizeErrors(data).length > 0) {
      console.error('getParties error:', normalizeErrors(data));
      return [];
    }

    const namespace = getConfiguredParticipantNamespace();
    const raw = normalizeArrayResult(data);
    const list = raw
      .map((p) => ({
        identifier: p?.identifier ?? p?.party ?? String(p),
        displayName: p?.displayName ?? p?.localMetadata?.annotations?.displayName ?? null,
      }))
      .filter((p) => p.identifier);

    if (!namespace) {
      return list;
    }

    return list.filter((p) => {
      const id = String(p.identifier);
      return id === namespace || id.endsWith(`::${namespace}`);
    });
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

  // Query contracts as the bootstrap party (for protocol singletons visible only to bootstrap party).
  queryAsBootstrap: async (templateId) => {
    let token = await getToken();
    const partyId = await resolveBootstrapParty(token);

    const result = await queryActiveContracts(token, partyId, templateId);
    if (result.res.status === 401) {
      token = await getToken();
      const retry = await queryActiveContracts(token, partyId, templateId);
      if (retry.res.status === 401) {
        handleUnauthorized();
        throw new Error('Session expired');
      }
      throwIfErrors(retry.data);
      return normalizeActiveContractsResponse(retry.data, templateId);
    }
    throwIfErrors(result.data);
    return normalizeActiveContractsResponse(result.data, templateId);
  },

  getBootstrapParty: async () => {
    const token = await getFreshToken();
    return resolveBootstrapParty(token);
  },

  // Query contracts (v2 active-contracts normalized to v1-compatible contract shape).
  query: async (templateId) => {
    let token = await getFreshToken();

    const partyId = parsePartyIdentifier(currentParty) || parsePartyIdentifier(getPartyFromStorage());
    if (!partyId) {
      throw new Error('No active party selected');
    }

    const result = await queryActiveContracts(token, partyId, templateId);
    if (result.res.status === 401) {
      clearToken();
      token = await getFreshToken();
      const retry = await queryActiveContracts(token, partyId, templateId);
      if (retry.res.status === 401) {
        handleUnauthorized();
        throw new Error('Session expired');
      }
      throwIfErrors(retry.data);
      return normalizeActiveContractsResponse(retry.data, templateId);
    }
    throwIfErrors(result.data);
    return normalizeActiveContractsResponse(result.data, templateId);
  },

  /**
   * Exercise choice via v2 submit-and-wait.
   * Uses ExerciseCommand discriminator and returns exercise result in v1-compatible style.
   * @param {string|null} [actAsParty=null] - If provided, use this party for actAs (e.g. bootstrap party for factory exercises).
   */
  exercise: async (templateId, contractId, choice, argument, actAsParty = null) => {
    let token = await getFreshToken();

    const partyId = (actAsParty != null && (parsePartyIdentifier(actAsParty) || String(actAsParty).trim()) || null)
      || parsePartyIdentifier(currentParty)
      || parsePartyIdentifier(getPartyFromStorage());
    if (!partyId) {
      throw new Error('No active party selected');
    }

    const normalizedArgument = {};
    for (const [k, v] of Object.entries(argument)) {
      normalizedArgument[k] = normalizePartyValue(v);
    }

    const doFetch = (authToken) =>
      fetch(`${API_BASE}/commands/submit-and-wait`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          commandId: makeCommandId(),
          actAs: [partyId],
          commands: [
            {
              ExerciseCommand: {
                templateId,
                contractId,
                choice,
                choiceArgument: normalizedArgument,
              },
            },
          ],
        }),
      });

    let res = await doFetch(token);
    if (res.status === 401) {
      clearToken();
      token = await getFreshToken();
      res = await doFetch(token);
      if (res.status === 401) {
        handleUnauthorized();
        throw new Error('Session expired');
      }
    }

    const data = await parseJsonResponse(res);
    if (!res.ok) {
      console.error('[damlApiV2] exercise failed:', res.status, JSON.stringify(data));
      throw new Error(`Exercise ${choice} failed (${res.status}): ${JSON.stringify(data)}`);
    }
    throwIfErrors(data);

    if (Object.prototype.hasOwnProperty.call(data, 'result')) return data.result;
    if (Object.prototype.hasOwnProperty.call(data, 'exerciseResult')) return data.exerciseResult;
    if (Object.prototype.hasOwnProperty.call(data?.completion ?? {}, 'exerciseResult')) {
      return data.completion.exerciseResult;
    }
    return data;
  },

  /**
   * Create contract via v2 submit-and-wait.
   * Uses CreateCommand discriminator. Same auth, base URL, and error handling as exercise.
   * @param {string} templateId - Full template ID (packageId:module:entity).
   * @param {Record<string, unknown>} createArgument - Flat create arguments (party fields normalized).
   */
  createContract: async (templateId, createArgument) => {
    let token = await getFreshToken();

    const partyId = parsePartyIdentifier(currentParty) || parsePartyIdentifier(getPartyFromStorage());
    if (!partyId) {
      throw new Error('No active party selected');
    }

    const normalizedArgument = {};
    for (const [k, v] of Object.entries(createArgument)) {
      normalizedArgument[k] = normalizePartyValue(v);
    }

    const doFetch = (authToken) =>
      fetch(`${API_BASE}/commands/submit-and-wait`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          commandId: makeCommandId(),
          actAs: [partyId],
          commands: [
            {
              CreateCommand: {
                templateId,
                createArgument: normalizedArgument,
              },
            },
          ],
        }),
      });

    let res = await doFetch(token);
    if (res.status === 401) {
      clearToken();
      token = await getFreshToken();
      res = await doFetch(token);
      if (res.status === 401) {
        handleUnauthorized();
        throw new Error('Session expired');
      }
    }

    const data = await parseJsonResponse(res);
    if (!res.ok) {
      console.error('[damlApiV2] createContract failed:', res.status, JSON.stringify(data));
      throw new Error(`Create failed (${res.status}): ${JSON.stringify(data)}`);
    }
    throwIfErrors(data);

    if (Object.prototype.hasOwnProperty.call(data, 'result')) return data.result;
    if (Object.prototype.hasOwnProperty.call(data, 'contractId')) return data.contractId;
    if (Object.prototype.hasOwnProperty.call(data?.completion ?? {}, 'contractId')) {
      return data.completion.contractId;
    }
    return data;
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
      position: position ?? null,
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
    return damlApi.exercise(TEMPLATES.VaultParameters, vaultParamsCid, 'CreateLenderOffer', args);
  },

  acceptLenderOffer: async (lenderOfferCid, args) => {
    return damlApi.exercise(TEMPLATES.LenderOffer, lenderOfferCid, 'AcceptOffer', args);
  },
};

export const loginWithCredentials = (username, password) => damlApi.loginWithCredentials(username, password);
