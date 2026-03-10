import { useState, useRef, useCallback } from 'react';

function truncatePartyId(partyId) {
  if (!partyId || partyId.length < 30) return partyId || '—';
  const parts = partyId.split('::');
  if (parts.length === 2) {
    const name = parts[0];
    const hex = parts[1];
    return `${name}::${hex.slice(0, 6)}...${hex.slice(-4)}`;
  }
  return `${partyId.slice(0, 20)}...${partyId.slice(-4)}`;
}

function ReviewRow({ label, value }) {
  return (
    <div className="flex justify-between items-baseline py-3 border-b border-border last:border-b-0">
      <span className="text-secondary text-sm font-sans">{label}</span>
      <span className="text-foreground text-sm font-mono text-right truncate max-w-[60%]" title={value}>{value}</span>
    </div>
  );
}

export default function ReviewStep({ vaultType, config, onDeploy }) {
  const [deploying, setDeploying] = useState(false);
  const buttonRef = useRef(null);

  const handleDeployClick = useCallback(() => {
    setDeploying(true);
    setTimeout(() => {
      onDeploy();
    }, 900);
  }, [onDeploy]);

  const isCompliance = vaultType === 'compliance';

  const canDeploy = isCompliance
    ? config.svPartyId?.trim().length > 0 && config.lockTier > 0 && parseFloat(config.lockAmount) > 0
    : config.asset?.length > 0 && parseFloat(config.depositAmount) > 0;

  const lockPct = ((config.lockPercentage ?? 0) * 100).toFixed(0);

  return (
    <div className="w-full max-w-xl">
      <style>{`
        @keyframes shockwaveRing {
          from {
            transform: scale(1);
            opacity: 0.6;
          }
          to {
            transform: scale(3);
            opacity: 0;
          }
        }
        @keyframes screenFlash {
          0%, 100% { opacity: 0; }
          50% { opacity: 0.08; }
        }
        .review-shockwave-ring {
          animation: shockwaveRing 800ms ease-out forwards;
          border-color: var(--accent);
        }
        .review-screen-flash {
          animation: screenFlash 400ms ease-out;
          background: var(--accent);
        }
      `}</style>

      <div className="mb-12">
        <h1 className="text-3xl font-sans font-semibold text-foreground tracking-tight mb-3">
          Review &amp; Deploy
        </h1>
        <p className="text-secondary text-base font-sans">
          Confirm your vault configuration. This will submit a transaction to the Canton ledger.
        </p>
      </div>

      <div className="bg-panel border border-border rounded-lg p-6 mb-8">
        <div className="text-accent text-xs font-mono mb-4 tracking-widest">
          {isCompliance ? 'COMPLIANCE VAULT' : 'YIELD VAULT'}
        </div>

        {isCompliance ? (
          <>
            <ReviewRow label="SV Party" value={truncatePartyId(config.svPartyId)} />
            <ReviewRow label="Lock Tier" value={config.lockTier ? `Tier ${config.lockTier}` : '—'} />
            <ReviewRow
              label="Initial CC"
              value={
                config.lockAmount != null && String(config.lockAmount).trim() !== ''
                  ? String(config.lockAmount)
                  : '—'
              }
            />
            <ReviewRow
              label="Lock Percentage"
              value={`${Number.isNaN(Number(lockPct)) ? '0' : lockPct}%`}
            />
          </>
        ) : (
          <>
            <ReviewRow label="Asset" value={config.asset || '—'} />
            <ReviewRow
              label="Initial Deposit"
              value={`${Number.isFinite(parseFloat(config.depositAmount || 0))
                ? parseFloat(config.depositAmount || 0).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 6,
                  })
                : '0.00'} ${config.asset || ''}`}
            />
          </>
        )}
      </div>

      <button
        ref={buttonRef}
        type="button"
        onClick={handleDeployClick}
        disabled={!canDeploy}
        className={`w-full py-4 rounded-lg font-mono font-medium text-sm tracking-wide transition-all duration-300 ${
          canDeploy
            ? 'bg-accent text-canvas hover:opacity-90 cursor-pointer'
            : 'bg-border text-muted cursor-not-allowed'
        } ${deploying ? 'pointer-events-none opacity-70' : ''}`}
      >
        {deploying ? 'Initiating...' : 'Deploy Vault'}
      </button>

      {!canDeploy && (
        <p className="text-danger text-xs font-sans text-center mt-3">
          Complete all fields to deploy.
        </p>
      )}

      {deploying && (
        <div className="fixed inset-0 z-50 pointer-events-none" aria-hidden>
          <div className="absolute inset-0 review-screen-flash" />
          <div
            className="absolute left-1/2 -translate-x-1/2 bottom-28"
            style={{ width: 0, height: 0 }}
          >
            <div
              className="absolute rounded-full border-2 review-shockwave-ring"
              style={{
                width: 100,
                height: 100,
                left: -50,
                top: -50,
                animationDelay: '0ms',
              }}
            />
            <div
              className="absolute rounded-full border-2 review-shockwave-ring"
              style={{
                width: 60,
                height: 60,
                left: -30,
                top: -30,
                animationDelay: '150ms',
              }}
            />
            <div
              className="absolute rounded-full border-2 review-shockwave-ring"
              style={{
                width: 30,
                height: 30,
                left: -15,
                top: -15,
                animationDelay: '300ms',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
