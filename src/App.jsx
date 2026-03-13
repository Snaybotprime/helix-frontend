import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { useState, useEffect, useCallback } from 'react';

const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('./services/damlApiV2.js')
  : require('./services/damlApi.js');
import { HelixDataProvider, useHelixData } from './context/HelixDataContext';
import { usePhaseDetection } from './hooks/usePhaseDetection';
import TickerBar from './components/Dashboard/TickerBar';
import V2Header from './components/Dashboard/V2Header';
import OnboardingFlow from './components/Onboarding/OnboardingFlow';
import LoginScreen from './components/LoginScreen';
import ModularDashboard from './components/Dashboard/ModularDashboard';
import BloombergDashboard from './components/Dashboard/BloombergDashboard';
import PrivateBankDashboard from './components/Dashboard/PrivateBankDashboard';
import MissionControlDashboard from './components/Dashboard/MissionControlDashboard';

// Track data-theme attribute so React re-renders on theme switch
function useTheme() {
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'helix'
  );
  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(document.documentElement.getAttribute('data-theme') || 'helix');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

function AppContent({ user, onLogout, onLogin }) {
  const { phase, needsOnboarding, loading } = usePhaseDetection(user);
  const { v2VaultFactory } = useHelixData();
  const [showWalletModal, setShowWalletModal] = useState(false);
  const theme = useTheme();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 fade-in">
          <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
          <span className="text-muted text-[11px] font-mono tracking-wider uppercase">Scanning ledger</span>
        </div>
      </div>
    );
  }

  if (needsOnboarding) {
    return (
      <div>
        <OnboardingFlow
          onLogout={onLogout}
          userParty={user?.identifier ?? ''}
          onComplete={async ({ vaultType, config }) => {
            try {
              if (!v2VaultFactory) {
                console.error('[Helix] No V2VaultFactory contract found on ledger');
                return;
              }
              const factoryCid = v2VaultFactory.contractId;
              const factoryTemplateId = v2VaultFactory.templateId ?? TEMPLATES.V2VaultFactory;
              const actAsParty = typeof user === 'string' ? user : user?.identifier;

              if (vaultType === 'compliance') {
                await damlApi.exercise(factoryTemplateId, factoryCid, 'CreateComplianceVault', {
                  user: actAsParty, svPartyId: config.svPartyId,
                  initialCC: config.lockAmount || '0', targetTier: config.lockTier,
                  currentTime: new Date().toISOString(),
                  initialLifetimeEarnings: config.initialLifetimeEarnings ?? '0',
                }, actAsParty);
              } else if (vaultType === 'yield') {
                await damlApi.exercise(factoryTemplateId, factoryCid, 'CreateYieldVault', {
                  user: actAsParty, asset: config.asset,
                  initialDeposit: config.depositAmount || '0',
                  currentTime: new Date().toISOString(),
                }, actAsParty);
              }
              console.log('[Helix] Vault created successfully.');
            } catch (err) {
              console.error('[Helix] Vault creation failed:', err);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen ambient-glow"
      style={{
        backgroundColor:
          theme === 'bloomberg' ? '#000000' :
          theme === 'private-bank' ? '#F4F0E8' :
          theme === 'mission-ctrl' ? '#060d14' :
          'var(--color-canvas)',
      }}
    >
      <V2Header
        user={user}
        phase={phase}
        onLogout={onLogout}
        onOpenWalletModal={() => setShowWalletModal(true)}
      />

      <TickerBar />

      <main className="pt-[6.25rem] px-2 pb-2">
        {theme === 'bloomberg' ? (
          <BloombergDashboard />
        ) : theme === 'private-bank' ? (
          <PrivateBankDashboard />
        ) : theme === 'mission-ctrl' ? (
          <MissionControlDashboard />
        ) : (
          <ModularDashboard role={phase === 'protocol' ? 'operator' : 'sv'} />
        )}
      </main>

      {showWalletModal && (
        <LoginScreen
          onLogin={(payload) => {
            onLogin(payload);
            setShowWalletModal(false);
          }}
        />
      )}
    </div>
  );
}

function App() {
  const [isInitialized, setIsInitialized] = useState(false);
  const [initError, setInitError] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const runInit = async () => {
    setInitError(null);
    setLoading(true);
    try {
      await damlApi.init();
      const party = damlApi.restoreSession();
      if (party) setUser(party);
      setIsInitialized(true);
    } catch (err) {
      console.warn('[Helix] Init failed, entering dev/preview mode:', err?.message);
      setIsInitialized(true);
      setUser({ identifier: 'dev-user', displayName: 'Dev User' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    runInit().then(() => { if (cancelled) return; });
    return () => { cancelled = true; };
  }, []);

  const handleLoginWithCredentials = ({ token, party, username }) => {
    setUser({ identifier: party, displayName: username || party?.split('::')[0] || null });
  };

  const handleLogout = () => {
    damlApi.logout();
    setUser(null);
  };

  /* Loading state */
  if (loading && !initError) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
          <span className="text-muted text-[11px] font-mono tracking-wider uppercase">Initializing</span>
        </div>
      </div>
    );
  }

  /* Error state */
  if (initError) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="glass p-8 w-96 text-center fade-in">
          <div className="w-12 h-12 rounded-full bg-danger/10 flex items-center justify-center mx-auto mb-4">
            <span className="text-danger text-xl">!</span>
          </div>
          <h1 className="text-lg font-semibold text-foreground font-sans mb-2">Connection Failed</h1>
          <p className="text-secondary text-[13px] mb-5 font-sans">{initError}</p>
          <button type="button" onClick={runInit} className="btn btn-primary btn-md">
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  /* Login screen */
  if (!isInitialized || !user) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center ambient-glow">
        <LoginScreen onLogin={handleLoginWithCredentials} />
      </div>
    );
  }

  return (
    <HelixDataProvider damlApi={damlApi} party={user}>
      <AppContent
        user={user}
        onLogout={handleLogout}
        onLogin={handleLoginWithCredentials}
      />
    </HelixDataProvider>
  );
}

export default App;
