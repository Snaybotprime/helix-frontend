import React, { useRef, useEffect, useCallback } from 'react';

/*
 * THEMED WIDGET WRAPPER
 * Structurally different panel chrome per theme.
 * Includes ResizeObserver auto-sizing for react-grid-layout.
 */

function getTheme() {
  if (typeof document === 'undefined') return 'helix';
  return document.documentElement.getAttribute('data-theme') || 'helix';
}

// ── Category Colors (per-theme) ──
const CATEGORY_STYLES = {
  helix: {
    compliance: { border: '#10b981', bg: 'rgba(16,185,129,0.06)', text: '#10b981' },
    lending:    { border: '#60a5fa', bg: 'rgba(96,165,250,0.06)', text: '#60a5fa' },
    yield:      { border: '#fbbf24', bg: 'rgba(251,191,36,0.06)', text: '#fbbf24' },
    protocol:   { border: '#a78bfa', bg: 'rgba(167,139,250,0.06)', text: '#a78bfa' },
  },
  bloomberg: {
    compliance: { border: '#00ff88', bg: 'transparent', text: '#00ff88' },
    lending:    { border: '#ff9500', bg: 'transparent', text: '#ff9500' },
    yield:      { border: '#ffaa00', bg: 'transparent', text: '#ffaa00' },
    protocol:   { border: '#ff6600', bg: 'transparent', text: '#ff6600' },
  },
  'private-bank': {
    compliance: { border: '#B89B6A', bg: 'transparent', text: '#B89B6A' },
    lending:    { border: '#7CB87C', bg: 'transparent', text: '#7CB87C' },
    yield:      { border: '#D4A84B', bg: 'transparent', text: '#D4A84B' },
    protocol:   { border: '#8B6AAE', bg: 'transparent', text: '#8B6AAE' },
  },
  cinematic: {
    compliance: { border: '#66ffaa', bg: 'rgba(102,255,170,0.04)', text: '#66ffaa' },
    lending:    { border: '#7e38ff', bg: 'rgba(126,56,255,0.04)', text: '#7e38ff' },
    yield:      { border: '#c24af9', bg: 'rgba(194,74,249,0.04)', text: '#c24af9' },
    protocol:   { border: '#3864ff', bg: 'rgba(56,100,255,0.04)', text: '#3864ff' },
  },
  'mission-ctrl': {
    compliance: { border: '#00ff66', bg: 'transparent', text: '#00ff66' },
    lending:    { border: '#4488aa', bg: 'transparent', text: '#4488aa' },
    yield:      { border: '#ffaa00', bg: 'transparent', text: '#ffaa00' },
    protocol:   { border: '#aa66ff', bg: 'transparent', text: '#aa66ff' },
  },
  swiss: {
    compliance: { border: '#000000', bg: 'transparent', text: '#000000' },
    lending:    { border: '#E63B2E', bg: 'transparent', text: '#E63B2E' },
    yield:      { border: '#DD8800', bg: 'transparent', text: '#DD8800' },
    protocol:   { border: '#555555', bg: 'transparent', text: '#555555' },
  },
  midnight: {
    compliance: { border: '#4ade80', bg: 'rgba(74,222,128,0.05)', text: '#4ade80' },
    lending:    { border: '#5b8def', bg: 'rgba(91,141,239,0.05)', text: '#5b8def' },
    yield:      { border: '#fbbf24', bg: 'rgba(251,191,36,0.05)', text: '#fbbf24' },
    protocol:   { border: '#818cf8', bg: 'rgba(129,140,248,0.05)', text: '#818cf8' },
  },
  carbon: {
    compliance: { border: '#42be65', bg: 'transparent', text: '#42be65' },
    lending:    { border: '#08bdba', bg: 'transparent', text: '#08bdba' },
    yield:      { border: '#f1c21b', bg: 'transparent', text: '#f1c21b' },
    protocol:   { border: '#0f62fe', bg: 'transparent', text: '#0f62fe' },
  },
};

function getCatStyle(theme, category) {
  return CATEGORY_STYLES[theme]?.[category] || CATEGORY_STYLES.helix[category] || { border: '#4A90D9', bg: 'transparent', text: '#4A90D9' };
}

// Helper: content area with inner ref for ResizeObserver measurement
function ContentArea({ contentRef, Component, style }) {
  return (
    <div className="flex-1 overflow-auto" style={style}>
      <div ref={contentRef}>
        {Component ? <Component /> : null}
      </div>
    </div>
  );
}


// ── HELIX (default) ──
function HelixWrapper({ widgetId, component: Component, title, category, isLocked, onRemove, contentRef }) {
  const cat = getCatStyle('helix', category);
  return (
    <div id={widgetId} className="h-full flex flex-col bg-panel border border-border rounded overflow-hidden group"
      style={{ borderLeft: `3px solid ${cat.border}`, borderBottom: '2px solid var(--accent)' }}>
      <div className={`flex items-center justify-between px-3 py-1.5 border-b border-border ${!isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''}`}>
        <span className="text-sm font-medium text-foreground tracking-tight truncate">{title}</span>
        {!isLocked && (
          <button type="button" onClick={onRemove} className="text-muted hover:text-danger text-xs ml-2 opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
        )}
      </div>
      <ContentArea contentRef={contentRef} Component={Component} />
    </div>
  );
}


// ── BLOOMBERG ──
function BloombergWrapper({ widgetId, component: Component, title, category, isLocked, onRemove, contentRef }) {
  const cat = getCatStyle('bloomberg', category);
  return (
    <div id={widgetId} className="h-full flex flex-col overflow-hidden group"
      style={{ background: '#0a0a0a', border: '1px solid #1e1e1e', borderBottom: '2px solid #ff9500', borderRadius: 0 }}>
      <div className={`flex items-center justify-between px-2.5 py-1 border-b ${!isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''}`}
        style={{ borderColor: '#1e1e1e', background: '#060606' }}>
        <div className="flex items-center gap-2">
          <span style={{ width: 6, height: 6, background: cat.border, display: 'inline-block', flexShrink: 0 }} />
          <span style={{ fontSize: 10, fontWeight: 700, color: '#ff9500', textTransform: 'uppercase', letterSpacing: '0.12em', fontFamily: "'JetBrains Mono', monospace" }}>{title}</span>
        </div>
        {!isLocked && (
          <button type="button" onClick={onRemove} style={{ color: '#555', background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, opacity: 0 }} className="group-hover:opacity-100 transition-opacity">✕</button>
        )}
      </div>
      <ContentArea contentRef={contentRef} Component={Component} />
    </div>
  );
}


// ── PRIVATE BANK ──
function PrivateBankWrapper({ widgetId, component: Component, title, category, isLocked, onRemove, contentRef }) {
  const cat = getCatStyle('private-bank', category);
  return (
    <div id={widgetId} className="h-full flex flex-col overflow-hidden group"
      style={{ background: '#FDFBF7', border: '1px solid #E0D9CD', borderRadius: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.04)', position: 'relative' }}>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${cat.border}, ${cat.border}88)`, borderRadius: '16px 16px 0 0' }} />
      <div className={`flex items-center justify-between px-4 py-2.5 border-b ${!isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''}`}
        style={{ borderColor: '#E8E2D6' }}>
        <span style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 15, fontWeight: 600, color: '#2C2417', letterSpacing: '-0.02em' }}>{title}</span>
        {!isLocked && (
          <button type="button" onClick={onRemove} style={{ color: '#B0A898', background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, opacity: 0 }} className="group-hover:opacity-100 transition-opacity">✕</button>
        )}
      </div>
      <ContentArea contentRef={contentRef} Component={Component} />
    </div>
  );
}


// ── CINEMATIC ──
function CinematicWrapper({ widgetId, component: Component, title, category, isLocked, onRemove, contentRef }) {
  const cat = getCatStyle('cinematic', category);
  return (
    <div id={widgetId} className="h-full flex flex-col overflow-hidden group"
      style={{
        background: 'rgba(255,255,255,0.04)',
        backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.08)', borderRadius: 20,
        boxShadow: `0 0 30px ${cat.border}08`,
        position: 'relative',
      }}>
      <div style={{ position: 'absolute', top: -30, right: -30, width: 80, height: 80, borderRadius: '50%', background: cat.border, filter: 'blur(50px)', opacity: 0.08, pointerEvents: 'none' }} />
      <div className={`flex items-center justify-between px-4 py-2 border-b ${!isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''}`}
        style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: "'Space Grotesk', sans-serif" }}>{title}</span>
        {!isLocked && (
          <button type="button" onClick={onRemove} style={{ color: 'rgba(255,255,255,0.2)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, opacity: 0 }} className="group-hover:opacity-100 transition-opacity">✕</button>
        )}
      </div>
      <ContentArea contentRef={contentRef} Component={Component} style={{ position: 'relative', zIndex: 1 }} />
    </div>
  );
}


// ── MISSION CONTROL ──
function MissionCtrlWrapper({ widgetId, component: Component, title, category, isLocked, onRemove, contentRef }) {
  const cat = getCatStyle('mission-ctrl', category);
  return (
    <div id={widgetId} className="h-full flex flex-col overflow-hidden group"
      style={{
        background: '#0a1018', border: '1px solid #1a2838', borderRadius: 4,
        position: 'relative',
      }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(rgba(0,255,102,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,102,0.02) 1px, transparent 1px)', backgroundSize: '20px 20px', pointerEvents: 'none' }} />
      <div className={`flex items-center justify-between px-2.5 py-1 border-b ${!isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''}`}
        style={{ borderColor: '#1a2838', background: 'rgba(0,20,40,0.5)', position: 'relative', zIndex: 1 }}>
        <div className="flex items-center gap-2">
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: cat.border, boxShadow: `0 0 6px ${cat.border}60` }} />
          <span style={{ fontSize: 10, fontWeight: 400, color: '#4488aa', textTransform: 'uppercase', letterSpacing: '0.15em', fontFamily: "'Share Tech Mono', monospace" }}>{title}</span>
        </div>
        <span style={{ fontSize: 8, color: '#223344', fontFamily: "'Share Tech Mono', monospace" }}>NOMINAL</span>
      </div>
      <ContentArea contentRef={contentRef} Component={Component} style={{ position: 'relative', zIndex: 1 }} />
    </div>
  );
}


// ── SWISS ──
function SwissWrapper({ widgetId, component: Component, title, category, isLocked, onRemove, contentRef }) {
  const cat = getCatStyle('swiss', category);
  return (
    <div id={widgetId} className="h-full flex flex-col overflow-hidden group"
      style={{ background: '#FFFFFF', borderTop: '3px solid #000000', borderRadius: 0 }}>
      <div className={`flex items-center justify-between px-3 py-2 ${!isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''}`}>
        <span style={{ fontSize: 11, fontWeight: 900, color: '#000000', textTransform: 'uppercase', letterSpacing: '0.15em', fontFamily: "'Archivo', 'Helvetica Neue', sans-serif" }}>{title}</span>
        {!isLocked && (
          <button type="button" onClick={onRemove} style={{ color: '#999', background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, opacity: 0 }} className="group-hover:opacity-100 transition-opacity">✕</button>
        )}
      </div>
      <div style={{ height: 1, background: '#E5E5E0' }} />
      <ContentArea contentRef={contentRef} Component={Component} />
    </div>
  );
}


// ── MIDNIGHT ──
function MidnightWrapper({ widgetId, component: Component, title, category, isLocked, onRemove, contentRef }) {
  const cat = getCatStyle('midnight', category);
  return (
    <div id={widgetId} className="h-full flex flex-col overflow-hidden group"
      style={{ background: '#111528', border: '1px solid #252B45', borderRadius: 12, borderLeft: `3px solid ${cat.border}`, boxShadow: '0 1px 8px rgba(91,141,239,0.04)' }}>
      <div className={`flex items-center justify-between px-3 py-1.5 border-b ${!isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''}`}
        style={{ borderColor: '#252B45' }}>
        <span style={{ fontSize: 13, fontWeight: 500, color: '#C8CEE0', fontFamily: "'Inter', sans-serif" }}>{title}</span>
        {!isLocked && (
          <button type="button" onClick={onRemove} style={{ color: '#454D68', background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, opacity: 0 }} className="group-hover:opacity-100 transition-opacity">✕</button>
        )}
      </div>
      <ContentArea contentRef={contentRef} Component={Component} />
    </div>
  );
}


// ── CARBON ──
function CarbonWrapper({ widgetId, component: Component, title, category, isLocked, onRemove, contentRef }) {
  const cat = getCatStyle('carbon', category);
  return (
    <div id={widgetId} className="h-full flex flex-col overflow-hidden group"
      style={{ background: '#1E1E1E', border: '1px solid #333333', borderTop: `2px solid ${cat.border}`, borderRadius: 0 }}>
      <div className={`flex items-center justify-between px-3 py-1.5 border-b ${!isLocked ? 'widget-drag-handle cursor-grab active:cursor-grabbing' : ''}`}
        style={{ borderColor: '#333333' }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: '#D4D4D4', fontFamily: "'IBM Plex Mono', monospace" }}>{title}</span>
        {!isLocked && (
          <button type="button" onClick={onRemove} style={{ color: '#525252', background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, opacity: 0 }} className="group-hover:opacity-100 transition-opacity">✕</button>
        )}
      </div>
      <ContentArea contentRef={contentRef} Component={Component} />
    </div>
  );
}


// ── ROUTER with auto-resize ──
const WRAPPER_MAP = {
  helix: HelixWrapper,
  bloomberg: BloombergWrapper,
  'private-bank': PrivateBankWrapper,
  cinematic: CinematicWrapper,
  'mission-ctrl': MissionCtrlWrapper,
  swiss: SwissWrapper,
  midnight: MidnightWrapper,
  carbon: CarbonWrapper,
};

export default function WidgetWrapper({
  widgetId,
  component,
  title,
  category,
  isLocked,
  onRemove,
  onContentResize,
}) {
  const contentRef = useRef(null);
  const rafRef = useRef(null);
  const lastHeight = useRef(0);

  const measure = useCallback(() => {
    const el = contentRef.current;
    if (!el || !onContentResize) return;
    const contentHeight = el.scrollHeight;
    const totalHeight = contentHeight + 44;
    if (totalHeight !== lastHeight.current) {
      lastHeight.current = totalHeight;
      onContentResize(widgetId, totalHeight);
    }
  }, [widgetId, onContentResize]);

  useEffect(() => {
    const el = contentRef.current;
    if (!el || !onContentResize) return;

    const debouncedMeasure = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(measure);
    };

    const observer = new ResizeObserver(debouncedMeasure);
    observer.observe(el);
    window.addEventListener('resize', debouncedMeasure);
    requestAnimationFrame(measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', debouncedMeasure);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [measure, onContentResize]);

  const theme = getTheme();
  const Wrapper = WRAPPER_MAP[theme] || HelixWrapper;

  return (
    <Wrapper
      widgetId={widgetId}
      component={component}
      title={title}
      category={category}
      isLocked={isLocked}
      onRemove={onRemove}
      contentRef={contentRef}
    />
  );
}
