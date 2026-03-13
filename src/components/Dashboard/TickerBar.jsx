import { useRef, useEffect, useState } from 'react';
import { useTickerData } from '../../hooks/useTickerData';

/*
 * THEMED TICKER BAR
 * Structurally different per theme.
 * Replaces original TickerBar.jsx
 */

const FLASH_DURATION_MS = 1000;

function getTheme() {
  if (typeof document === 'undefined') return 'helix';
  return document.documentElement.getAttribute('data-theme') || 'helix';
}

function useFlashState(data, loading) {
  const prevDataRef = useRef(null);
  const [flash, setFlash] = useState({});
  const flashTimerRef = useRef(null);

  useEffect(() => {
    if (loading) return;
    const prev = prevDataRef.current;
    const newFlash = {};
    const compare = (key, curr) => {
      if (prev == null) return;
      const prevVal = prev[key];
      if (prevVal === undefined || curr === prevVal) return;
      if (typeof curr === 'number' && typeof prevVal === 'number') {
        if (curr > prevVal) newFlash[key] = 'up';
        else if (curr < prevVal) newFlash[key] = 'down';
      }
    };
    compare('tvl', data.tvl);
    compare('totalDebt', data.totalDebt);
    compare('utilization', data.utilization);
    compare('borrowRate', data.borrowRate);
    if (Object.keys(newFlash).length > 0) {
      setFlash((f) => ({ ...f, ...newFlash }));
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setFlash({}), FLASH_DURATION_MS);
    }
    prevDataRef.current = { ...data };
    return () => { if (flashTimerRef.current) clearTimeout(flashTimerRef.current); };
  }, [data, loading]);

  return flash;
}

function buildMetrics(data) {
  return [
    { key: 'tvl', label: 'TVL', value: `$${data.tvl.toLocaleString(undefined, { maximumFractionDigits: 0 })}` },
    { key: 'totalDebt', label: 'Total Debt', value: `$${data.totalDebt.toLocaleString(undefined, { maximumFractionDigits: 0 })}` },
    { key: 'utilization', label: 'Utilization', value: `${data.utilization.toFixed(1)}%` },
    { key: 'borrowRate', label: 'Borrow Rate', value: data.borrowRate != null ? `${(data.borrowRate * 100).toFixed(1)}%` : '—' },
    { key: 'positions', label: 'Positions', value: String(data.activeVaults) },
    { key: 'ccPrice', label: 'CC', value: data.ccPrice != null ? `$${data.ccPrice.toFixed(2)}` : '—' },
    { key: 'pccRatio', label: 'pCC/CC', value: data.pccRatio != null ? data.pccRatio.toFixed(4) : '—' },
    { key: 'userCCBalance', label: 'Balance', value: `${(data.userCCBalance ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} CC` },
  ];
}

// ── DEFAULT / HELIX / MIDNIGHT ──
function DefaultTicker({ data, flash, metrics }) {
  return (
    <div className="sticky top-[3.25rem] z-40 h-10 px-3 flex items-center justify-around gap-3 border-b border-border bg-panel shadow-sm">
      {metrics.map(({ key, label, value }) => (
        <div key={key} className="flex flex-col items-center min-w-0">
          <span className="text-secondary text-xs font-sans truncate">{label}</span>
          <span className={`font-mono text-sm text-foreground transition-colors duration-1000 ${flash[key] === 'up' ? 'text-success' : flash[key] === 'down' ? 'text-danger' : ''}`}>
            {value}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── BLOOMBERG ──
function BloombergTicker({ data, flash, metrics }) {
  return (
    <div className="sticky top-[3.25rem] z-40 px-3 flex items-center gap-5 border-b overflow-x-auto"
      style={{ height: 32, background: '#030303', borderColor: '#111', fontFamily: "'JetBrains Mono', monospace" }}>
      {metrics.map(({ key, label, value }) => (
        <div key={key} style={{ display: 'flex', gap: 5, alignItems: 'baseline', whiteSpace: 'nowrap' }}>
          <span style={{ color: '#444', fontSize: 9, fontWeight: 700 }}>{label.toUpperCase()}</span>
          <span style={{ color: flash[key] === 'up' ? '#00ff88' : flash[key] === 'down' ? '#ff4444' : '#ff9500', fontSize: 12, transition: 'color 0.4s' }}>{value}</span>
        </div>
      ))}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
        <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#00ff88', animation: 'pulse 2s infinite' }} />
        <span style={{ color: '#00ff88', fontSize: 9, fontWeight: 700 }}>LIVE</span>
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }`}</style>
    </div>
  );
}

// ── PRIVATE BANK ──
function PrivateBankTicker({ data, flash, metrics }) {
  return (
    <div className="sticky top-[3.25rem] z-40 flex gap-8 px-10 overflow-x-auto"
      style={{ height: 48, background: 'linear-gradient(135deg, #2C2417, #3A3025)', alignItems: 'center' }}>
      {metrics.slice(0, 6).map(({ key, label, value }) => (
        <div key={key}>
          <div style={{ fontSize: 9, color: '#9E9585', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 1, fontFamily: "'DM Sans', sans-serif" }}>{label}</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: '#FDFBF7', fontFamily: "'Playfair Display', Georgia, serif" }}>{value}</div>
        </div>
      ))}
    </div>
  );
}

// ── CINEMATIC ──
function CinematicTicker({ data, flash, metrics }) {
  return (
    <div className="sticky top-[3.25rem] z-40 mx-6 my-0 px-5 flex items-center gap-6 overflow-x-auto"
      style={{ height: 38, background: 'rgba(255,255,255,0.02)', borderRadius: 14, border: '1px solid rgba(255,255,255,0.05)', fontFamily: "'Space Grotesk', sans-serif" }}>
      {metrics.map(({ key, label, value }) => (
        <div key={key} style={{ display: 'flex', gap: 5, alignItems: 'baseline', whiteSpace: 'nowrap' }}>
          <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: flash[key] === 'up' ? '#66ffaa' : flash[key] === 'down' ? '#ff6666' : '#fff', transition: 'color 0.4s' }}>{value}</span>
        </div>
      ))}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
        <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#66ffaa', boxShadow: '0 0 6px #66ffaa', animation: 'cpulse 2s infinite' }} />
        <span style={{ fontSize: 9, color: '#66ffaa', fontWeight: 700 }}>LIVE</span>
      </div>
      <style>{`@keyframes cpulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.4;transform:scale(0.8)} }`}</style>
    </div>
  );
}

// ── MISSION CONTROL ──
function MissionCtrlTicker({ data, flash, metrics }) {
  return (
    <div className="sticky top-[3.25rem] z-40 flex gap-0 border-b overflow-x-auto"
      style={{ background: '#080e16', borderColor: '#1a2838', fontFamily: "'Share Tech Mono', monospace" }}>
      {metrics.map(({ key, label, value }) => (
        <div key={key} style={{ flex: 1, padding: '4px 8px', borderRight: '1px solid #0d1820' }}>
          <div style={{ fontSize: 8, color: '#223344', letterSpacing: '0.15em' }}>{label.toUpperCase()}</div>
          <div style={{ fontSize: 11, color: '#00ff66', display: 'flex', alignItems: 'center', gap: 4, textShadow: '0 0 6px rgba(0,255,102,0.2)' }}>
            <div style={{ width: 4, height: 4, borderRadius: '50%', background: '#00ff66', flexShrink: 0 }} />
            {value}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── SWISS ──
function SwissTicker({ data, flash, metrics }) {
  return (
    <div className="sticky top-[3.25rem] z-40 px-8 flex items-center gap-8 overflow-x-auto"
      style={{ height: 36, background: '#000000', fontFamily: "'Archivo', 'Helvetica Neue', sans-serif" }}>
      {metrics.map(({ key, label, value }) => (
        <div key={key} style={{ display: 'flex', gap: 6, alignItems: 'baseline', whiteSpace: 'nowrap' }}>
          <span style={{ fontSize: 9, fontWeight: 800, color: '#666', letterSpacing: '0.12em' }}>{label.toUpperCase()}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#fff' }}>{value}</span>
        </div>
      ))}
    </div>
  );
}

// ── CARBON ──
function CarbonTicker({ data, flash, metrics }) {
  return (
    <div className="sticky top-[3.25rem] z-40 px-4 flex items-center gap-6 border-b overflow-x-auto"
      style={{ height: 36, background: '#161616', borderColor: '#333', fontFamily: "'IBM Plex Mono', monospace" }}>
      {metrics.map(({ key, label, value }) => (
        <div key={key} style={{ display: 'flex', gap: 5, alignItems: 'baseline', whiteSpace: 'nowrap' }}>
          <span style={{ fontSize: 9, color: '#525252', fontWeight: 600 }}>{label}</span>
          <span style={{ fontSize: 12, color: flash[key] === 'up' ? '#42be65' : flash[key] === 'down' ? '#da1e28' : '#08bdba', fontWeight: 500, transition: 'color 0.4s' }}>{value}</span>
        </div>
      ))}
    </div>
  );
}

// ── ROUTER ──
const TICKER_MAP = {
  helix: DefaultTicker,
  bloomberg: BloombergTicker,
  'private-bank': PrivateBankTicker,
  cinematic: CinematicTicker,
  'mission-ctrl': MissionCtrlTicker,
  swiss: SwissTicker,
  midnight: DefaultTicker,
  carbon: CarbonTicker,
};

export default function TickerBar() {
  const { data, loading } = useTickerData();
  const flash = useFlashState(data, loading);

  if (loading) {
    return (
      <div className="sticky top-[3.25rem] z-40 h-9 px-4 flex items-center justify-center border-b border-border bg-canvas text-foreground text-xs font-sans">
        Loading ticker...
      </div>
    );
  }

  const theme = getTheme();
  const metrics = buildMetrics(data);
  const Ticker = TICKER_MAP[theme] || DefaultTicker;
  return <Ticker data={data} flash={flash} metrics={metrics} />;
}
