import { useState, useEffect, useRef } from 'react';

const PHASES = [
  { key: 'initializing', label: 'Initializing Vault', progress: 25, durationMs: 800 },
  { key: 'signing', label: 'Requesting Signature', progress: 50, durationMs: 1000 },
  { key: 'submitting', label: 'Submitting to Canton', progress: 75, durationMs: 1200 },
  { key: 'confirming', label: 'Confirming on Ledger', progress: 100, durationMs: 600 },
];

const SUCCESS_HOLD_MS = 1200;

export default function DeployingStep({ vaultType, onTransitionToDashboard }) {
  const [phase, setPhase] = useState('initializing');
  const [elapsedPhaseIndex, setElapsedPhaseIndex] = useState(0);
  const timersRef = useRef([]);

  useEffect(() => {
    const clearAll = () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };

    if (phase === 'success') {
      const id = setTimeout(() => {
        onTransitionToDashboard();
      }, SUCCESS_HOLD_MS);
      timersRef.current.push(id);
      return clearAll;
    }

    const currentIndex = PHASES.findIndex((p) => p.key === phase);
    if (currentIndex < 0 || currentIndex >= PHASES.length) return undefined;

    const current = PHASES[currentIndex];
    const id = setTimeout(() => {
      if (currentIndex === PHASES.length - 1) {
        setPhase('success');
        setElapsedPhaseIndex(PHASES.length);
      } else {
        setPhase(PHASES[currentIndex + 1].key);
        setElapsedPhaseIndex(currentIndex + 1);
      }
    }, current.durationMs);
    timersRef.current.push(id);
    return clearAll;
  }, [phase, onTransitionToDashboard]);

  const currentProgress =
    phase === 'success' ? 100 : elapsedPhaseIndex * 25;

  const vaultLabel =
    vaultType === 'compliance' ? 'COMPLIANCE VAULT' : vaultType === 'yield' ? 'YIELD VAULT' : 'VAULT';

  return (
    <div className="w-full max-w-md mx-auto">
      <style>{`
        @keyframes phaseGlow {
          from { box-shadow: 0 0 0 var(--accent); }
          to { box-shadow: 0 0 8px var(--accent); }
        }
        @keyframes checkScale {
          0% { transform: scale(0.8); opacity: 0; }
          60% { transform: scale(1.05); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        .deploy-phase-glow {
          animation: phaseGlow 1.2s ease-in-out infinite alternate;
        }
        .deploy-check-scale {
          animation: checkScale 300ms ease-out forwards;
        }
      `}</style>

      <div className="text-accent text-xs font-mono mb-6 tracking-widest">
        {vaultLabel}
      </div>

      {phase !== 'success' ? (
        <div className="space-y-4 text-left">
          {PHASES.map((p, index) => {
            const isActive = phase === p.key;
            const isComplete = elapsedPhaseIndex > index;
            return (
              <div
                key={p.key}
                className="flex items-center gap-3"
              >
                <div className="flex-shrink-0 flex items-center justify-center">
                  {isComplete ? (
                    <div
                      className="w-2 h-2 rounded-full bg-success deploy-check-scale"
                      style={{ animationDuration: '200ms' }}
                    />
                  ) : isActive ? (
                    <div
                      className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse deploy-phase-glow"
                      style={{ boxShadow: '0 0 8px var(--accent)' }}
                    />
                  ) : (
                    <div className="w-2 h-2 rounded-full bg-border" />
                  )}
                </div>
                <span
                  className={`text-sm font-sans flex-1 ${
                    isActive ? 'text-foreground' : isComplete ? 'text-secondary' : 'text-muted'
                  }`}
                >
                  {p.label}
                </span>
                {isComplete && (
                  <svg
                    className="w-4 h-4 text-success flex-shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {isActive && (
                  <span className="text-muted text-xs font-mono">...</span>
                )}
              </div>
            );
          })}

          <div className="mt-6">
            <div className="h-0.5 w-full bg-border rounded-full overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-500 ease-out"
                style={{ width: `${currentProgress}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center text-center py-8">
          <div
            className="w-24 h-24 rounded-full border-2 border-accent flex items-center justify-center deploy-check-scale"
            style={{ boxShadow: '0 0 60px rgba(74, 144, 217, 0.3)' }}
          >
            <svg
              className="w-12 h-12 text-success"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-3xl font-sans font-semibold text-foreground mt-8 mb-3 tracking-tight">
            Vault Deployed
          </h2>
          <p className="text-sm text-secondary font-sans">
            Entering dashboard...
          </p>
        </div>
      )}
    </div>
  );
}
