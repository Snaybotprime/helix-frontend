import { useState, useEffect, useRef, useCallback } from 'react';

/*
 * HELIX THEME SELECTOR v2
 * Full-screen takeover with live mini-previews of each theme
 * showing actual dashboard chrome. Keyboard navigable.
 */

const STORAGE_KEY = 'helix-theme';

const THEMES = [
  { id: 'helix', name: 'Helix', desc: 'Default dark · blue accent', font: "'Inter', sans-serif", mono: "'JetBrains Mono', monospace", canvas: '#0D0D14', panel: '#12121A', border: '#2A2A3C', fg: '#E0E0E8', secondary: '#8888A0', muted: '#555566', accent: '#4A90D9', success: '#00C853', danger: '#FF3B3B', warning: '#FFB300', radius: 6 },
  { id: 'bloomberg', name: 'Bloomberg', desc: 'Terminal · orange on black', font: "'JetBrains Mono', monospace", mono: "'JetBrains Mono', monospace", canvas: '#000000', panel: '#0A0A0A', border: '#1E1E1E', fg: '#E8E8E8', secondary: '#999999', muted: '#555555', accent: '#FF9500', success: '#00FF88', danger: '#FF4444', warning: '#FFAA00', radius: 0 },
  { id: 'private-bank', name: 'Private Bank', desc: 'Cream & gold · serif', font: "'Playfair Display', Georgia, serif", mono: "'IBM Plex Mono', monospace", canvas: '#F4F0E8', panel: '#FDFBF7', border: '#E0D9CD', fg: '#2C2417', secondary: '#8B7355', muted: '#B0A898', accent: '#B89B6A', success: '#7CB87C', danger: '#C47A5A', warning: '#D4A84B', radius: 16 },
  { id: 'cinematic', name: 'Cinematic', desc: 'Glass morphism · purple glow', font: "'Space Grotesk', sans-serif", mono: "'JetBrains Mono', monospace", canvas: '#080818', panel: 'rgba(255,255,255,0.05)', border: 'rgba(255,255,255,0.08)', fg: '#FFFFFF', secondary: 'rgba(255,255,255,0.55)', muted: 'rgba(255,255,255,0.25)', accent: '#7E38FF', success: '#66FFAA', danger: '#FF6666', warning: '#FFBB55', radius: 20, glow: true },
  { id: 'mission-ctrl', name: 'Mission Control', desc: 'NASA · green phosphor', font: "'Share Tech Mono', monospace", mono: "'Share Tech Mono', monospace", canvas: '#060D14', panel: '#0A1018', border: '#1A2838', fg: '#88AACC', secondary: '#4488AA', muted: '#223344', accent: '#00FF66', success: '#00FF66', danger: '#FF4444', warning: '#FFAA00', radius: 4, grid: true },
  { id: 'swiss', name: 'Swiss', desc: 'Brutalist · red/black · no ornament', font: "'Archivo', 'Helvetica Neue', sans-serif", mono: "'Archivo', sans-serif", canvas: '#FAFAF8', panel: '#FFFFFF', border: '#E5E5E0', fg: '#000000', secondary: '#555555', muted: '#999999', accent: '#E63B2E', success: '#00AA44', danger: '#E63B2E', warning: '#DD8800', radius: 0 },
  { id: 'midnight', name: 'Midnight', desc: 'Deep indigo · soft blue', font: "'Inter', sans-serif", mono: "'IBM Plex Mono', monospace", canvas: '#0B0E1A', panel: '#111528', border: '#252B45', fg: '#C8CEE0', secondary: '#7B83A0', muted: '#454D68', accent: '#5B8DEF', success: '#4ADE80', danger: '#F87171', warning: '#FBBF24', radius: 12 },
  { id: 'carbon', name: 'Carbon', desc: 'Industrial · IBM · cyan steel', font: "'IBM Plex Mono', monospace", mono: "'IBM Plex Mono', monospace", canvas: '#161616', panel: '#1E1E1E', border: '#333333', fg: '#D4D4D4', secondary: '#8D8D8D', muted: '#525252', accent: '#08BDBA', success: '#42BE65', danger: '#DA1E28', warning: '#F1C21B', radius: 0 },
];

function MiniPreview({ t }) {
  const panelBg = t.glow ? 'rgba(255,255,255,0.06)' : t.panel;
  const r = Math.min(t.radius, 8);
  return (
    <div style={{ background: t.canvas, width: '100%', height: 138, fontFamily: t.font, position: 'relative', overflow: 'hidden' }}>
      {t.glow && <>
        <div style={{ position: 'absolute', top: -20, right: -15, width: 70, height: 70, borderRadius: '50%', background: `radial-gradient(circle, ${t.accent}25, transparent 70%)`, filter: 'blur(16px)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: -10, left: 10, width: 50, height: 50, borderRadius: '50%', background: `radial-gradient(circle, ${t.success}12, transparent 70%)`, filter: 'blur(12px)', pointerEvents: 'none' }} />
      </>}
      {t.grid && <div style={{ position: 'absolute', inset: 0, backgroundImage: `linear-gradient(${t.accent}08 1px, transparent 1px), linear-gradient(90deg, ${t.accent}08 1px, transparent 1px)`, backgroundSize: '10px 10px', pointerEvents: 'none' }} />}

      {/* Header */}
      <div style={{ height: 20, padding: '0 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${t.border}`, position: 'relative', zIndex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <svg viewBox="0 0 251.19 251.19" style={{ width: 9, height: 9 }}><rect fill={t.accent} x="167.45" y="167.49" width="83.79" height="83.7"/><path fill={t.accent} d="M7.14,167.49A124.6,124.6,0,0,0,0,209.34v41.85H83.75V209.34a41.83,41.83,0,0,1,41.85-41.85,124.52,124.52,0,0,0,41.85-7.18,125.51,125.51,0,0,0,51.73-34.67A123.65,123.65,0,0,0,244.05,83.7a124.13,124.13,0,0,0,7.19-41.85V0H167.45V41.85A41.83,41.83,0,0,1,125.6,83.7,125.36,125.36,0,0,0,32,125.64,123.47,123.47,0,0,0,7.14,167.49Z"/></svg>
          <span style={{ fontSize: 7, fontWeight: 700, color: t.accent, letterSpacing: 0.8 }}>HELIX</span>
        </div>
        <div style={{ width: 5, height: 5, borderRadius: '50%', background: t.success }} />
      </div>

      {/* Ticker */}
      <div style={{ height: 14, padding: '0 8px', display: 'flex', alignItems: 'center', gap: 8, borderBottom: `1px solid ${t.border}`, position: 'relative', zIndex: 1 }}>
        {['TVL 14.5M', 'UTIL 33.6%', 'APY 4.85%'].map(s => <span key={s} style={{ fontSize: 6.5, color: t.accent, fontFamily: t.mono, whiteSpace: 'nowrap' }}>{s}</span>)}
      </div>

      {/* Panels */}
      <div style={{ padding: 5, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, position: 'relative', zIndex: 1 }}>
        <div style={{ background: panelBg, border: `1px solid ${t.border}`, borderRadius: r, padding: 5, backdropFilter: t.glow ? 'blur(8px)' : undefined }}>
          <div style={{ fontSize: 6, color: t.muted, fontFamily: t.mono, letterSpacing: 0.5, textTransform: 'uppercase' }}>Compliance</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: t.accent, fontFamily: t.font, lineHeight: 1, margin: '2px 0' }}>68.2%</div>
          <div style={{ height: 3, background: t.border, borderRadius: 1, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: '68%', background: t.accent }} />
          </div>
          <div style={{ display: 'flex', gap: 2, marginTop: 3 }}>
            <div style={{ flex: 1, height: 12, borderRadius: Math.min(r, 3), background: `${t.success}18`, border: `1px solid ${t.success}30`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 5.5, color: t.success, fontWeight: 700, fontFamily: t.mono }}>DEPOSIT</span>
            </div>
            <div style={{ flex: 1, height: 12, borderRadius: Math.min(r, 3), border: `1px solid ${t.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 5.5, color: t.secondary, fontWeight: 700, fontFamily: t.mono }}>WITHDRAW</span>
            </div>
          </div>
        </div>
        <div style={{ background: panelBg, border: `1px solid ${t.border}`, borderRadius: r, padding: 5, backdropFilter: t.glow ? 'blur(8px)' : undefined }}>
          <div style={{ fontSize: 6, color: t.muted, fontFamily: t.mono, letterSpacing: 0.5, textTransform: 'uppercase' }}>pCC Position</div>
          <div style={{ fontSize: 15, fontWeight: 800, color: t.fg, fontFamily: t.font, lineHeight: 1, margin: '2px 0' }}>850K</div>
          <div style={{ height: 8, display: 'flex', borderRadius: Math.min(r, 3), overflow: 'hidden', background: t.border }}>
            <div style={{ width: '38%', background: `${t.accent}50` }} />
            <div style={{ flex: 1, background: `${t.success}15` }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
            <span style={{ fontSize: 5.5, color: t.accent, fontFamily: t.mono }}>pledged</span>
            <span style={{ fontSize: 5.5, color: t.success, fontFamily: t.mono }}>free</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ThemeCard({ theme, active, onSelect, idx }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={() => onSelect(theme.id)}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: 'none', border: 'none', cursor: 'pointer', padding: 0, textAlign: 'left', width: '100%',
        opacity: 0, animation: `tcIn 0.35s ease ${idx * 50}ms forwards`,
        transform: hover && !active ? 'translateY(-3px) scale(1.01)' : 'translateY(0) scale(1)',
        transition: 'transform 0.2s ease',
      }}
    >
      <div style={{
        borderRadius: 14, overflow: 'hidden',
        border: active ? `2px solid ${theme.accent}` : '2px solid rgba(255,255,255,0.06)',
        boxShadow: active ? `0 0 0 1px ${theme.accent}30, 0 12px 40px ${theme.accent}15` : hover ? '0 12px 32px rgba(0,0,0,0.4)' : '0 4px 12px rgba(0,0,0,0.2)',
        transition: 'border-color 0.25s, box-shadow 0.25s',
      }}>
        <MiniPreview t={theme} />
        <div style={{ padding: '9px 11px', background: theme.canvas, borderTop: `1px solid ${theme.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: theme.fg, fontFamily: theme.font, lineHeight: 1.1 }}>{theme.name}</div>
            <div style={{ fontSize: 9, color: theme.muted, fontFamily: theme.mono, marginTop: 1 }}>{theme.desc}</div>
          </div>
          {active && (
            <div style={{ width: 20, height: 20, borderRadius: '50%', background: theme.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={theme.canvas === '#000000' || theme.canvas.startsWith('rgba') || theme.canvas.startsWith('#0') ? '#fff' : theme.canvas} strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12" /></svg>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

function Overlay({ open, onClose, current, onSelect }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const h = (e) => {
      if (e.key === 'Escape') onClose();
      const ci = THEMES.findIndex(t => t.id === current);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); onSelect(THEMES[(ci + 1) % THEMES.length].id); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); onSelect(THEMES[(ci - 1 + THEMES.length) % THEMES.length].id); }
      if (e.key === 'Enter') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, current, onClose, onSelect]);

  if (!open) return null;
  return (
    <div ref={ref} onClick={e => { if (e.target === ref.current) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 99999, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, animation: 'oIn 0.2s ease' }}>

      <div style={{ marginBottom: 20, textAlign: 'center', animation: 'tcIn 0.3s ease forwards' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 6 }}>
          <svg viewBox="0 0 251.19 251.19" style={{ width: 26, height: 26 }}><rect fill="#7e38ff" x="167.45" y="167.49" width="83.79" height="83.7"/><path fill="#7e38ff" d="M7.14,167.49A124.6,124.6,0,0,0,0,209.34v41.85H83.75V209.34a41.83,41.83,0,0,1,41.85-41.85,124.52,124.52,0,0,0,41.85-7.18,125.51,125.51,0,0,0,51.73-34.67A123.65,123.65,0,0,0,244.05,83.7a124.13,124.13,0,0,0,7.19-41.85V0H167.45V41.85A41.83,41.83,0,0,1,125.6,83.7,125.36,125.36,0,0,0,32,125.64,123.47,123.47,0,0,0,7.14,167.49Z"/><rect fill="#c24af9" x="-0.04" width="83.79" height="83.7"/></svg>
          <span style={{ color: '#fff', fontSize: 20, fontWeight: 700, fontFamily: "'Inter', sans-serif", letterSpacing: -0.5 }}>Choose Your Theme</span>
        </div>
        <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: 12, fontFamily: "'Inter', sans-serif" }}>Arrow keys to browse · Enter to confirm · Esc to close</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 220px)', gap: 14, maxHeight: 'calc(100vh - 160px)', overflowY: 'auto', padding: '2px 2px 12px' }}>
        {THEMES.map((t, i) => <ThemeCard key={t.id} theme={t} active={current === t.id} onSelect={onSelect} idx={i} />)}
      </div>

      <button onClick={onClose} style={{ marginTop: 14, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: '7px 28px', color: 'rgba(255,255,255,0.5)', fontSize: 12, cursor: 'pointer', fontFamily: "'Inter', sans-serif", transition: 'all 0.2s', opacity: 0, animation: 'tcIn 0.3s ease 400ms forwards' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.1)'; e.currentTarget.style.color = '#fff'; }}
        onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; e.currentTarget.style.color = 'rgba(255,255,255,0.5)'; }}>
        Done
      </button>

      <style>{`
        @keyframes oIn { from{opacity:0} to{opacity:1} }
        @keyframes tcIn { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
      `}</style>
    </div>
  );
}

export default function ThemeSelector() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem(STORAGE_KEY) || 'helix'; } catch { return 'helix'; } });
  const [open, setOpen] = useState(false);
  const handleSelect = useCallback((id) => { setTheme(id); document.documentElement.setAttribute('data-theme', id); try { localStorage.setItem(STORAGE_KEY, id); } catch {} }, []);
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); }, []);

  const t = THEMES.find(x => x.id === theme) || THEMES[0];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="flex items-center gap-2 text-secondary hover:text-accent text-xs font-mono px-2.5 py-1.5 border border-border rounded-lg transition-all duration-200 hover:border-accent/40 hover:bg-accent/5 group"
        title="Change theme">
        <div className="flex gap-0.5">
          <div style={{ width: 8, height: 8, borderRadius: 2, background: t.accent }} />
          <div style={{ width: 8, height: 8, borderRadius: 2, background: t.canvas, border: `1px solid ${t.border}` }} />
        </div>
        <span className="hidden sm:inline group-hover:text-accent transition-colors">{t.name}</span>
      </button>
      <Overlay open={open} onClose={() => setOpen(false)} current={theme} onSelect={handleSelect} />
    </>
  );
}

export { THEMES };
