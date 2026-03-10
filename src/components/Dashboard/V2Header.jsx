import WalletStatus from '../Wallet/WalletStatus';
import ThemeToggle from '../ThemeToggle';

const PHASE_LABELS = {
  'vault-manager': 'Vault Manager',
  'yield-strategist': 'Yield Strategist',
  'liquidity-operator': 'Liquidity Operator',
  protocol: 'Protocol',
};

const PHASE_COLORS = {
  'vault-manager': 'text-accent',
  'yield-strategist': 'text-success',
  'liquidity-operator': 'text-warning',
  protocol: 'text-secondary',
};

export default function V2Header({
  user,
  phase,
  theme,
  onCycleTheme,
  onLogout,
  onOpenWalletModal,
}) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[3.25rem] border-b border-border bg-canvas px-6 py-3 flex justify-between items-center">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold text-accent font-sans tracking-tight">Helix</h1>
        {phase && (
          <div className="flex items-center gap-2">
            <span className="text-muted text-xs font-mono">|</span>
            <span
              className={`text-xs font-mono ${
                PHASE_COLORS[phase] ?? 'text-secondary'
              }`}
            >
              {PHASE_LABELS[phase] ?? phase}
            </span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <button
          type="button"
          onClick={onCycleTheme}
          className="text-secondary hover:text-accent text-xs font-sans transition-colors"
          title={`Switch to ${theme === 'helix' ? 'Bloomberg' : 'Helix'} theme`}
        >
          {theme === 'helix' ? '● Bloomberg' : '● Helix'}
        </button>
        <WalletStatus
          user={user}
          onDisconnect={onLogout}
          onOpenModal={onOpenWalletModal}
        />
      </div>
    </header>
  );
}

