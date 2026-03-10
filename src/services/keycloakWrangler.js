const AUTH_MODE_SANDBOX = 'sandbox';
const AUTH_MODE_DEVNET = 'devnet';
const REFRESH_BUFFER_MS = 60 * 1000;

// Must match damlApi.js exactly for sandbox fallback parity.
const SANDBOX_TEMP_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJodHRwczovL2RhbWwuY29tL2xlZGdlci1hcGkiOnsibGVkZ2VySWQiOiJzYW5kYm94IiwiYXBwbGljYXRpb25JZCI6ImhlbGl4IiwiYWN0QXMiOlsiQWxpY2UiXX19.';

let cachedAccessToken = null;
let cachedExpiryMs = 0;
let inflightTokenPromise = null;
let inflightDeferred = null;

function normalizeAuthMode() {
  const value = process.env.REACT_APP_AUTH_MODE;
  if (typeof value !== 'string' || value.trim().length === 0) {
    console.warn('REACT_APP_AUTH_MODE not set — defaulting to sandbox. Set explicitly in .env to suppress this warning.');
    return AUTH_MODE_SANDBOX;
  }
  return value.trim().toLowerCase();
}

function getEnvTrimmed(key) {
  const value = process.env[key];
  if (typeof value !== 'string') return '';
  return value.trim();
}

function assertDevNetEnv(requiredKeys) {
  const missing = requiredKeys.filter((key) => getEnvTrimmed(key).length === 0);
  if (missing.length > 0) {
    throw new Error(`DevNet credentials not configured — missing ${missing.join(', ')}; check .env`);
  }
}

function buildTokenEndpoint() {
  const baseUrl = getEnvTrimmed('REACT_APP_KEYCLOAK_URL').replace(/\/+$/, '');
  const realm = encodeURIComponent(getEnvTrimmed('REACT_APP_KEYCLOAK_REALM'));
  return `${baseUrl}/realms/${realm}/protocol/openid-connect/token`;
}

function parseJsonSafely(text) {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function decodeBase64Url(base64url) {
  const base64 = base64url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64url.length / 4) * 4, '=');

  if (typeof atob === 'function') {
    return atob(base64);
  }

  if (typeof Buffer !== 'undefined') {
    return Buffer.from(base64, 'base64').toString('utf-8');
  }

  throw new Error('No base64 decoder available');
}

function decodeJwtPayload(token) {
  if (typeof token !== 'string' || token.length === 0) {
    throw new Error('Invalid token received from Keycloak');
  }

  const parts = token.split('.');
  if (parts.length < 2 || parts[1].length === 0) {
    throw new Error('Invalid JWT format received from Keycloak');
  }

  const payloadJson = decodeBase64Url(parts[1]);
  try {
    return JSON.parse(payloadJson);
  } catch {
    throw new Error('Invalid JWT payload received from Keycloak');
  }
}

function extractExpiryMs(responseBody, accessToken) {
  const now = Date.now();
  const expiresInRaw = responseBody?.expires_in;
  const expiresIn = Number(expiresInRaw);

  if (Number.isFinite(expiresIn) && expiresIn > 0) {
    return now + expiresIn * 1000;
  }

  const payload = decodeJwtPayload(accessToken);
  const exp = Number(payload?.exp);
  if (Number.isFinite(exp) && exp > 0) {
    return exp * 1000;
  }

  throw new Error('Keycloak token response missing usable expiry (expires_in or token exp claim)');
}

function isClientSecretRequiredError(status, body, rawText) {
  const text = [
    body?.error,
    body?.error_description,
    body?.errorDescription,
    body?.message,
    body?.detail,
    rawText
  ].filter(Boolean).join(' ').toLowerCase();

  const code = String(body?.error ?? '').toLowerCase();
  const codeMatch = code === 'invalid_client' || code === 'unauthorized_client';
  const textMatch =
    text.includes('invalid_client') ||
    text.includes('unauthorized_client') ||
    text.includes('client secret') ||
    text.includes('secret required') ||
    text.includes('missing client secret') ||
    text.includes('client authentication failed');

  return status >= 400 && (codeMatch || textMatch);
}

function getErrorDetail(body, rawText, fallback) {
  if (typeof body?.error_description === 'string' && body.error_description.length > 0) {
    return body.error_description;
  }
  if (typeof body?.error === 'string' && body.error.length > 0) {
    return body.error;
  }
  if (typeof body?.message === 'string' && body.message.length > 0) {
    return body.message;
  }
  if (typeof rawText === 'string' && rawText.length > 0) {
    return rawText;
  }
  return fallback;
}

/**
 * Password grant for wallet-web-ui (public client). Does not mutate service-account token cache.
 * Returns { access_token, refresh_token, expires_in }. Throws on failure.
 */
export async function loginUser(username, password) {
  const endpoint = buildTokenEndpoint();
  const body = new URLSearchParams();
  body.set('grant_type', 'password');
  body.set('client_id', 'wallet-web-ui');
  body.set('username', username);
  body.set('password', password);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const rawText = await res.text();
  const parsed = parseJsonSafely(rawText);
  const responseBody = parsed && typeof parsed === 'object' ? parsed : {};

  if (!res.ok) {
    const detail = getErrorDetail(responseBody, rawText, res.statusText || 'Token request failed');
    throw new Error(`Keycloak login failed (${res.status}): ${detail}`);
  }

  const accessToken = responseBody?.access_token;
  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    throw new Error('Keycloak login response missing access_token');
  }

  return {
    access_token: accessToken,
    refresh_token: responseBody?.refresh_token ?? null,
    expires_in: responseBody?.expires_in ?? null,
  };
}

function hasFreshCachedToken() {
  if (typeof cachedAccessToken !== 'string' || cachedAccessToken.length === 0) return false;
  if (!Number.isFinite(cachedExpiryMs) || cachedExpiryMs <= 0) return false;
  return Date.now() < (cachedExpiryMs - REFRESH_BUFFER_MS);
}

async function fetchDevNetToken() {
  const endpoint = buildTokenEndpoint();
  const clientId = getEnvTrimmed('REACT_APP_KEYCLOAK_CLIENT_ID');

  const body = new URLSearchParams();
  body.set('grant_type', 'client_credentials');
  body.set('client_id', clientId);
  const clientSecret = getEnvTrimmed('REACT_APP_KEYCLOAK_CLIENT_SECRET');
  if (clientSecret.length > 0) {
    body.set('client_secret', clientSecret);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });

  const rawText = await res.text();
  const parsed = parseJsonSafely(rawText);
  const responseBody = parsed && typeof parsed === 'object' ? parsed : {};

  if (!res.ok) {
    if (isClientSecretRequiredError(res.status, responseBody, rawText)) {
      throw new Error('Keycloak client appears to require a client secret; current wrapper is client-id-only.');
    }
    const detail = getErrorDetail(responseBody, rawText, res.statusText || 'Token request failed');
    throw new Error(`Keycloak token request failed (${res.status}): ${detail}`);
  }

  const accessToken = responseBody?.access_token;
  if (typeof accessToken !== 'string' || accessToken.length === 0) {
    throw new Error('Keycloak token response missing access_token');
  }

  const expiryMs = extractExpiryMs(responseBody, accessToken);
  cachedAccessToken = accessToken;
  cachedExpiryMs = expiryMs;
  if (cachedExpiryMs <= REFRESH_BUFFER_MS) {
    cachedAccessToken = null;
    cachedExpiryMs = 0;
    throw new Error('Token expiry too short — no usable lifetime for refresh buffer');
  }
  return accessToken;
}

export async function getToken() {
  const mode = normalizeAuthMode();

  if (mode === AUTH_MODE_SANDBOX) {
    const operatorToken = getEnvTrimmed('REACT_APP_OPERATOR_TOKEN');
    return operatorToken.length > 0 ? operatorToken : SANDBOX_TEMP_TOKEN;
  }

  if (mode !== AUTH_MODE_DEVNET) {
    throw new Error(`Unsupported auth mode: ${mode}. Expected "sandbox" or "devnet".`);
  }

  assertDevNetEnv([
    'REACT_APP_KEYCLOAK_URL',
    'REACT_APP_KEYCLOAK_REALM',
    'REACT_APP_KEYCLOAK_CLIENT_ID'
  ]);

  if (hasFreshCachedToken()) {
    return cachedAccessToken;
  }

  if (inflightTokenPromise) {
    return inflightTokenPromise;
  }

  const deferred = {};
  deferred.promise = new Promise((resolve, reject) => {
    deferred.resolve = resolve;
    deferred.reject = reject;
  });
  inflightDeferred = deferred;
  inflightTokenPromise = deferred.promise;

  fetchDevNetToken()
    .then((t) => { deferred.resolve(t); })
    .catch((e) => { deferred.reject(e); })
    .finally(() => { inflightDeferred = null; inflightTokenPromise = null; });

  return inflightTokenPromise;
}

export function clearToken() {
  if (inflightDeferred) {
    inflightDeferred.reject(new Error('Token cache cleared during active request'));
    inflightDeferred = null;
  }
  inflightTokenPromise = null;
  cachedAccessToken = null;
  cachedExpiryMs = 0;
}
