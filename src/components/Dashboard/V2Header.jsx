import WalletStatus from '../Wallet/WalletStatus';
import ThemeSelector from '../ThemeSelector';

/*
 * THEMED V2 HEADER
 * Structurally different per theme.
 * Replaces original V2Header.jsx
 */

function getTheme() {
  if (typeof document === 'undefined') return 'helix';
  return document.documentElement.getAttribute('data-theme') || 'helix';
}

const PHASE_LABELS = {
  'vault-manager': 'Vault Manager',
  'yield-strategist': 'Yield Strategist',
  'liquidity-operator': 'Liquidity Operator',
  protocol: 'Protocol',
};

// ── HELIX (default) ──
function HelixHeader({ user, phase, onLogout, onOpenWalletModal }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-[3.25rem] border-b border-border bg-canvas px-6 py-3 flex justify-between items-center">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-semibold text-accent font-sans tracking-tight">Helix</h1>
        {phase && (
          <div className="flex items-center gap-2">
            <span className="text-muted text-xs font-mono">|</span>
            <span className="text-xs font-mono text-secondary">{PHASE_LABELS[phase] ?? phase}</span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-3">
        <ThemeSelector />
        <WalletStatus user={user} onDisconnect={onLogout} onOpenModal={onOpenWalletModal} />
      </div>
    </header>
  );
}

// ── BLOOMBERG ──
function BloombergHeader({ user, phase, onLogout, onOpenWalletModal }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center"
      style={{ height: '3.25rem', borderBottom: '2px solid #ff9500', background: '#050505', padding: '0 12px', fontFamily: "'JetBrains Mono', monospace" }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <HelixIcon color="#ff9500" size={20} />
        <span style={{ color: '#ff9500', fontWeight: 700, fontSize: 14, letterSpacing: 2 }}>HELIX</span>
        <span style={{ color: '#333', fontSize: 10 }}>pCC VAULT TERMINAL</span>
        {phase && <span style={{ background: '#00ff8820', color: '#00ff88', padding: '1px 8px', fontSize: 9, fontWeight: 700 }}>{(PHASE_LABELS[phase] ?? phase).toUpperCase()}</span>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <ThemeSelector />
        <WalletStatus user={user} onDisconnect={onLogout} onOpenModal={onOpenWalletModal} />
      </div>
    </header>
  );
}

// ── PRIVATE BANK ──
function PrivateBankHeader({ user, phase, onLogout, onOpenWalletModal }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center"
      style={{ height: '3.25rem', background: '#2C2417', padding: '0 40px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <HelixIcon color="#B89B6A" size={24} />
        <div>
          <div style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 16, fontWeight: 600, color: '#FDFBF7', letterSpacing: 0.5 }}>Helix Labs</div>
        </div>
        {phase && (
          <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', background: 'linear-gradient(135deg, #B89B6A, #D4AF72)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginLeft: 8 }}>
            {PHASE_LABELS[phase] ?? phase}
          </span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <ThemeSelector />
        <WalletStatus user={user} onDisconnect={onLogout} onOpenModal={onOpenWalletModal} />
      </div>
    </header>
  );
}

// ── CINEMATIC ──
function CinematicHeader({ user, phase, onLogout, onOpenWalletModal }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center"
      style={{ height: '3.25rem', background: 'transparent', padding: '0 32px', fontFamily: "'Space Grotesk', sans-serif" }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <HelixIcon color="#7e38ff" size={26} />
        <span style={{ fontSize: 18, fontWeight: 700, color: '#fff', letterSpacing: -0.5 }}>Helix</span>
        <div style={{ width: 1, height: 18, background: 'rgba(255,255,255,0.1)', margin: '0 2px' }} />
        <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', fontWeight: 500 }}>pCC Vault</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {phase && (
          <span style={{ fontSize: 11, padding: '4px 14px', background: 'rgba(126,56,255,0.15)', border: '1px solid rgba(126,56,255,0.25)', borderRadius: 10, color: '#fff', fontWeight: 500 }}>
            {PHASE_LABELS[phase] ?? phase}
          </span>
        )}
        <ThemeSelector />
        <WalletStatus user={user} onDisconnect={onLogout} onOpenModal={onOpenWalletModal} />
      </div>
    </header>
  );
}

// ── MISSION CONTROL ──
function MissionCtrlHeader({ user, phase, onLogout, onOpenWalletModal }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center"
      style={{ height: '3.25rem', borderBottom: '1px solid #1a2838', background: '#040a10', padding: '0 16px', fontFamily: "'Share Tech Mono', monospace" }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <HelixIcon color="#00ff66" size={20} />
        <span style={{ color: '#00ff66', fontSize: 13, letterSpacing: 3 }}>HELIX MISSION CONTROL</span>
        <span style={{ color: '#223344', fontSize: 10 }}>│</span>
        <span style={{ color: '#334455', fontSize: 10 }}>pCC VAULT OPS</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#00ff66', boxShadow: '0 0 6px #00ff6660' }} />
          <span style={{ color: '#00ff66' }}>ALL NOMINAL</span>
        </div>
        <ThemeSelector />
        <WalletStatus user={user} onDisconnect={onLogout} onOpenModal={onOpenWalletModal} />
      </div>
    </header>
  );
}

// ── SWISS ──
function SwissHeader({ user, phase, onLogout, onOpenWalletModal }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex justify-between items-end"
      style={{ height: '3.25rem', borderBottom: '1px solid #E5E5E0', background: '#FAFAF8', padding: '0 32px 8px', fontFamily: "'Archivo', 'Helvetica Neue', sans-serif" }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <HelixIcon color="#000" altColor="#E63B2E" size={24} />
          <span style={{ fontSize: 20, fontWeight: 900, color: '#000', letterSpacing: -0.5 }}>Helix Labs</span>
        </div>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#999', textTransform: 'uppercase', letterSpacing: '0.12em', paddingBottom: 2 }}>pCC Vault · Canton</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <ThemeSelector />
        <WalletStatus user={user} onDisconnect={onLogout} onOpenModal={onOpenWalletModal} />
      </div>
    </header>
  );
}

// ── CARBON ──
function CarbonHeader({ user, phase, onLogout, onOpenWalletModal }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 flex justify-between items-center"
      style={{ height: '3.25rem', borderBottom: '1px solid #333', background: '#161616', padding: '0 16px', fontFamily: "'IBM Plex Mono', monospace" }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <HelixIcon color="#08bdba" size={22} />
        <span style={{ fontSize: 14, fontWeight: 600, color: '#D4D4D4' }}>Helix</span>
        {phase && <span style={{ fontSize: 10, color: '#08bdba', fontWeight: 500, marginLeft: 4 }}>{PHASE_LABELS[phase] ?? phase}</span>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <ThemeSelector />
        <WalletStatus user={user} onDisconnect={onLogout} onOpenModal={onOpenWalletModal} />
      </div>
    </header>
  );
}

// ── Helix Icon (reusable SVG) ──
function HelixIcon({ color = '#7e38ff', altColor, size = 24 }) {
  return (
    <svg viewBox="0 0 251.19 251.19" style={{ width: size, height: size }}>
      <rect fill={color} x="167.45" y="167.49" width="83.79" height="83.7"/>
      <path fill={color} d="M7.14,167.49A124.6,124.6,0,0,0,0,209.34v41.85H83.75V209.34a41.83,41.83,0,0,1,41.85-41.85,124.52,124.52,0,0,0,41.85-7.18,125.51,125.51,0,0,0,51.73-34.67A123.65,123.65,0,0,0,244.05,83.7a124.13,124.13,0,0,0,7.19-41.85V0H167.45V41.85A41.83,41.83,0,0,1,125.6,83.7,125.36,125.36,0,0,0,32,125.64,123.47,123.47,0,0,0,7.14,167.49Z"/>
      <rect fill={altColor || color} x="-0.04" width="83.79" height="83.7" opacity={altColor ? 1 : 0.7}/>
    </svg>
  );
}

// ── ROUTER ──
const HEADER_MAP = {
  helix: HelixHeader,
  bloomberg: BloombergHeader,
  'private-bank': PrivateBankHeader,
  cinematic: CinematicHeader,
  'mission-ctrl': MissionCtrlHeader,
  swiss: SwissHeader,
  midnight: HelixHeader,
  carbon: CarbonHeader,
};

export default function V2Header({ user, phase, theme, onCycleTheme, onLogout, onOpenWalletModal }) {
  const currentTheme = getTheme();
  const Header = HEADER_MAP[currentTheme] || HelixHeader;
  return <Header user={user} phase={phase} onLogout={onLogout} onOpenWalletModal={onOpenWalletModal} />;
}
