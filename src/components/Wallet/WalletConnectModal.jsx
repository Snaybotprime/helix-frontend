import { useState, useEffect } from 'react';
const { damlApi } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');

function getDisplayName(party) {
  if (!party) return '';
  return party.displayName || party.identifier || '';
}

function isConnectedAs(currentUser, identityId) {
  if (!currentUser) return false;
  const disp = getDisplayName(currentUser);
  const id = String(identityId);
  return disp === id || (currentUser?.identifier?.toLowerCase?.()?.startsWith?.(id.toLowerCase()) ?? false);
}

function getPartyLabel(party) {
  if (!party) return '';
  return party.displayName || (party.identifier.length > 12 ? `${party.identifier.slice(0, 12)}...` : party.identifier);
}

export default function WalletConnectModal({ onLogin, onClose, currentUser }) {
  const [parties, setParties] = useState([]);
  const [partiesLoading, setPartiesLoading] = useState(true);
  const [partiesError, setPartiesError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    damlApi.getParties()
      .then((list) => {
        if (!cancelled) {
          setParties(list);
          setPartiesError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setPartiesError(err?.message ?? 'Failed to load parties');
          setParties([]);
        }
      })
      .finally(() => {
        if (!cancelled) setPartiesLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: '#000000cc' }}>
      <div className="bg-panel border border-border rounded p-5 w-full max-w-lg panel-accent">
        <div className="flex justify-between items-start mb-3">
          <div>
            <h2 className="text-base font-medium text-accent font-sans">Connect Wallet</h2>
            <p className="text-secondary text-xs font-sans mt-0.5">Select a network and wallet to continue</p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="text-secondary hover:text-foreground text-xl font-sans leading-none"
            >
              ×
            </button>
          )}
        </div>

        {/* Canton Network */}
        <section className="mb-4">
          <h3 className="text-xs font-medium text-secondary font-sans uppercase tracking-wide mb-2">
            Canton Network
          </h3>
          {damlApi.isSessionStale() && (
            <div className="mb-2 p-3 bg-yellow-500/20 border border-yellow-500/50 rounded text-yellow-600 dark:text-yellow-400 text-sm font-sans">
              Session expired — please reconnect.
            </div>
          )}
          <div className="space-y-2">
            {partiesLoading ? (
              <div className="p-3 text-secondary text-sm font-sans">Loading parties...</div>
            ) : partiesError ? (
              <div className="p-3 text-red-500 text-sm font-sans">{partiesError}</div>
            ) : (
              parties.map((party) => {
                const connected = isConnectedAs(currentUser, party.identifier);
                return (
                  <div
                    key={party.identifier}
                    className="flex items-center gap-3 p-3 bg-panel-hover border border-border rounded hover:border-accent transition-colors"
                  >
                    <div className="w-8 h-8 rounded flex items-center justify-center bg-accent/20 text-accent font-mono text-sm">
                      C
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-sans text-sm text-foreground">{getPartyLabel(party)}</span>
                    </div>
                    {connected ? (
                      <span className="flex items-center gap-1 text-success text-xs font-sans">
                        <span>✓</span> Connected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onLogin(party.identifier)}
                        className="px-3 py-1.5 bg-accent text-canvas font-mono text-xs hover:opacity-90 transition-opacity rounded"
                      >
                        Connect
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
