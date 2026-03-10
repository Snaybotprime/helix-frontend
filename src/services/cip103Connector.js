/**
 * CIP-103 dApp SDK Wallet Connector (Stub)
 *
 * Interface for Canton Network wallet connection via CIP-103 standard.
 * Supports: Console Wallet, Zoro/Canton Loop, institutional custodians
 * (Copper, Fireblocks, Dfns).
 *
 * Stub implementation — returns mock data. Real integration requires
 * @canton-network/dapp-sdk and window.canton provider.
 */

let _connected = false;
let _partyId = null;
let _walletType = null;

/**
 * Detect available CIP-103 wallet providers.
 * Real implementation checks window.canton (EIP-1193 style).
 * @returns {Promise<{ available: boolean, providers: string[] }>}
 */
export async function detectProviders() {
  // Stub: check for window.canton
  const hasCantonProvider = typeof window !== 'undefined' && window.canton != null;
  return {
    available: hasCantonProvider,
    providers: hasCantonProvider ? ['canton'] : [],
  };
}

/**
 * Connect to a CIP-103 wallet provider.
 * @param {string} [providerHint] - Optional provider preference
 * @returns {Promise<{ partyId: string, walletType: string, provider: string }>}
 */
export async function connectWallet(providerHint) {
  // Stub: simulate connection delay
  await new Promise((resolve) => setTimeout(resolve, 300));

  // Real implementation:
  // 1. Detect window.canton
  // 2. Request connection from provider
  // 3. Resolve PartyId from wallet
  // 4. Return connection details

  _connected = true;
  _partyId = 'stub::party-id';
  _walletType = providerHint || 'console-wallet';

  return {
    partyId: _partyId,
    walletType: _walletType,
    provider: 'stub',
  };
}

/**
 * Disconnect from wallet.
 * @returns {Promise<void>}
 */
export async function disconnectWallet() {
  _connected = false;
  _partyId = null;
  _walletType = null;
}

/**
 * Check if a wallet is currently connected.
 * @returns {boolean}
 */
export function isWalletConnected() {
  return _connected;
}

/**
 * Get the connected PartyId.
 * @returns {string|null}
 */
export function getConnectedPartyId() {
  return _partyId;
}

/**
 * Get the connected wallet type.
 * @returns {string|null} 'console-wallet' | 'zoro' | 'copper' | 'fireblocks' | 'dfns' | null
 */
export function getWalletType() {
  return _walletType;
}
