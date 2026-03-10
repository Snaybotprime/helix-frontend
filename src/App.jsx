import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { useState, useEffect } from 'react';

// Select v1 or v2 API based on env (REACT_APP_API_VERSION=v2 for DevNet)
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

const THEME_KEY = 'helix-theme';

function AppContent({ user, theme, onCycleTheme, onLogout, onLogin }) {
  const { phase, needsOnboarding, loading } = usePhaseDetection(user);
  const { v2VaultFactory } = useHelixData();
  const [showWalletModal, setShowWalletModal] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center" data-theme={theme}>
        <div className="text-accent font-mono text-sm animate-pulse">Scanning ledger...</div>
      </div>
    );
  }

  if (needsOnboarding) {
    return (
      <div data-theme={theme}>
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
                await damlApi.exercise(
                  factoryTemplateId,
                  factoryCid,
                  'CreateComplianceVault',
                  {
                    user: actAsParty,
                    svPartyId: config.svPartyId,
                    initialCC: config.lockAmount || '0',
                    targetTier: config.lockTier,
                    currentTime: new Date().toISOString(),
                    initialLifetimeEarnings: config.initialLifetimeEarnings ?? '0',
                  },
                  actAsParty
                );
              } else if (vaultType === 'yield') {
                await damlApi.exercise(
                  factoryTemplateId,
                  factoryCid,
                  'CreateYieldVault',
                  {
                    user: actAsParty,
                    asset: config.asset,
                    initialDeposit: config.depositAmount || '0',
                    currentTime: new Date().toISOString(),
                  },
                  actAsParty
                );
              }

              console.log('[Helix] Vault created successfully. Waiting for data context refresh...');
            } catch (err) {
              console.error('[Helix] Vault creation failed:', err);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas" data-theme={theme}>
      <V2Header
        user={user}
        phase={phase}
        theme={theme}
        onCycleTheme={onCycleTheme}
        onLogout={onLogout}
        onOpenWalletModal={() => setShowWalletModal(true)}
      />

      <TickerBar />

      <main className="pt-24 px-4 pb-4">
        <ModularDashboard role={phase === 'protocol' ? 'operator' : 'sv'} />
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
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'helix');
  const [isInitialized, setIsInitialized] = useState(false);
  const [initError, setInitError] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const cycleTheme = () => {
    const next = theme === 'helix' ? 'bloomberg' : 'helix';
    setTheme(next);
    localStorage.setItem(THEME_KEY, next);
  };

  const runInit = async () => {
    setInitError(null);
    setLoading(true);
    try {
      await damlApi.init();
      const party = damlApi.restoreSession();
      if (party) {
        setUser(party);
      }
      setIsInitialized(true);
    } catch (err) {
      setInitError(err?.message ?? 'Failed to initialize');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    runInit().then(() => {
      if (cancelled) return;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoginWithCredentials = ({ token, party, username }) => {
    setUser({ identifier: party, displayName: username || party?.split('::')[0] || null });
  };

  const handleLogout = () => {
    damlApi.logout();
    setUser(null);
  };

  if (loading && !initError) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center" data-theme={theme}>
        <div className="text-accent font-mono text-sm">Initializing protocol...</div>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center" data-theme={theme}>
        <div className="bg-panel border border-border rounded p-6 w-96 text-center panel-accent">
          <h1 className="text-lg font-semibold text-accent font-sans mb-3">Initialization Failed</h1>
          <p className="text-secondary text-sm mb-4 font-sans">{initError}</p>
          <button
            type="button"
            onClick={runInit}
            className="px-4 py-2 bg-accent text-canvas font-mono font-medium hover:opacity-90 transition-opacity"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!isInitialized || !user) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center" data-theme={theme}>
        <LoginScreen onLogin={handleLoginWithCredentials} />
      </div>
    );
  }

  return (
    <HelixDataProvider damlApi={damlApi} party={user}>
      <AppContent
        user={user}
        theme={theme}
        onCycleTheme={cycleTheme}
        onLogout={handleLogout}
        onLogin={handleLoginWithCredentials}
      />
    </HelixDataProvider>
  );
}

export default App;
