import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Menu,
  MoreVertical,
  Server,
  Shield,
  TrendingUp,
  Unlock,
  X,
  Coins,
} from 'lucide-react';
import { WIDGETS, WIDGET_CATEGORIES } from '../../utils/widgetRegistry';

const STORAGE_KEY = 'helix-sidebar-collapsed';

const CATEGORY_ICONS = {
  compliance: Shield,
  lending: Coins,
  yield: TrendingUp,
  protocol: Server,
};

const CATEGORY_COLORS = {
  compliance: '#7c5cfc',
  lending: '#c24af9',
  yield: '#ff6b35',
  protocol: '#f59e0b',
};

function getRoleWidgets(role) {
  const normalizedRole = role === 'operator' ? 'operator' : 'sv';
  return Object.values(WIDGETS).filter((widget) =>
    widget.roles.includes(normalizedRole)
  );
}

export default function DashboardSidebar({
  activeWidgets = [],
  onToggleWidget,
  isLocked,
  onToggleLock,
  onResetLayout,
  role,
  isCollapsed = false,
  onToggleCollapse,
}) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [visibleWidgetId, setVisibleWidgetId] = useState(null);
  const menuRef = useRef(null);
  const categorySectionRefs = useRef({});

  const activeWidgetSet = useMemo(() => new Set(activeWidgets), [activeWidgets]);

  const categoryGroups = useMemo(() => {
    const groups = {};
    getRoleWidgets(role).forEach((widget) => {
      if (!groups[widget.category]) groups[widget.category] = [];
      groups[widget.category].push(widget);
    });
    return Object.entries(groups)
      .sort((left, right) => {
        const lo = WIDGET_CATEGORIES[left[0]]?.order ?? 0;
        const ro = WIDGET_CATEGORIES[right[0]]?.order ?? 0;
        return lo - ro;
      })
      .map(([categoryKey, widgets]) => ({
        categoryKey,
        categoryMeta: WIDGET_CATEGORIES[categoryKey],
        widgets,
      }));
  }, [role]);

  useEffect(() => {
    if (!categoryGroups.length) { setSelectedCategory(null); return; }
    const exists = categoryGroups.some((g) => g.categoryKey === selectedCategory);
    if (!exists) setSelectedCategory(categoryGroups[0].categoryKey);
  }, [categoryGroups, selectedCategory]);

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, String(isCollapsed)); } catch {}
  }, [isCollapsed]);

  useEffect(() => {
    const handleResize = () => { if (window.innerWidth >= 768) setIsMobileOpen(false); };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handler = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setIsMenuOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [isMenuOpen]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = activeWidgets.map((id) => document.getElementById(id)).filter(Boolean);
    if (!elements.length) { setVisibleWidgetId(null); return; }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]) setVisibleWidgetId(visible[0].target.id);
      },
      { threshold: [0.25, 0.5, 0.75], rootMargin: '-120px 0px -35% 0px' }
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeWidgets]);

  const selectedCategoryGroup = useMemo(
    () => categoryGroups.find((g) => g.categoryKey === selectedCategory) ?? categoryGroups[0] ?? null,
    [categoryGroups, selectedCategory]
  );

  const navigateToWidget = (widgetId) => {
    if (!activeWidgetSet.has(widgetId)) return;
    document.getElementById(widgetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (window.innerWidth < 768) setIsMobileOpen(false);
  };

  const jumpToCategory = (key) => {
    setSelectedCategory(key);
    if (!isCollapsed) categorySectionRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* ── Category tabs ── */
  const renderCategoryNav = (collapsed) => (
    <div className={`border-b ${collapsed ? 'px-2 py-2' : 'px-3 py-2'}`} style={{ borderColor: 'var(--color-border)' }}>
      <div className={`flex ${collapsed ? 'flex-col' : 'flex-col'} gap-1`}>
        {categoryGroups.map((group) => {
          const Icon = CATEGORY_ICONS[group.categoryKey] || Shield;
          const isSelected = selectedCategory === group.categoryKey;
          const color = CATEGORY_COLORS[group.categoryKey] || '#7c5cfc';

          return (
            <button
              key={group.categoryKey}
              type="button"
              onClick={() => jumpToCategory(group.categoryKey)}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all duration-150 ${
                collapsed ? 'justify-center' : 'justify-between'
              } ${
                isSelected
                  ? 'text-foreground'
                  : 'text-muted hover:text-secondary'
              }`}
              style={isSelected ? { background: `${color}12`, color } : {}}
              title={group.categoryMeta?.label ?? group.categoryKey}
            >
              <div className={`flex items-center ${collapsed ? '' : 'gap-2'}`}>
                <Icon size={14} strokeWidth={isSelected ? 2 : 1.5} />
                {!collapsed && <span>{group.categoryMeta?.label ?? group.categoryKey}</span>}
              </div>
              {!collapsed && (
                <span className="text-[10px] font-mono opacity-50">{group.widgets.length}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  /* ── Widget list ── */
  const renderWidgetList = (collapsed) => {
    if (!categoryGroups.length) {
      return <div className="flex-1 px-3 py-4 text-[10px] font-mono text-muted">No widgets.</div>;
    }

    if (collapsed) {
      return (
        <div className="flex-1 overflow-y-auto px-1.5 py-2">
          <div className="space-y-1">
            {(selectedCategoryGroup?.widgets ?? []).map((widget) => {
              const isActive = activeWidgetSet.has(widget.id);
              const isVisible = visibleWidgetId === widget.id;
              const color = CATEGORY_COLORS[widget.category] || '#7c5cfc';
              return (
                <div key={widget.id} className="flex items-center justify-center gap-1">
                  <button
                    type="button"
                    className={`flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-bold uppercase transition-colors ${
                      isActive ? 'text-foreground hover:bg-elevated' : 'text-muted opacity-50'
                    }`}
                    style={isVisible ? { background: `${color}15`, color } : {}}
                    onClick={() => navigateToWidget(widget.id)}
                    disabled={!isActive}
                    title={widget.title}
                  >
                    {widget.title.slice(0, 2)}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWidget?.(widget.id)}
                    className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors ${
                      isActive ? 'text-accent hover:bg-accent-muted' : 'text-muted hover:text-accent'
                    }`}
                    title={isActive ? `Hide ${widget.title}` : `Show ${widget.title}`}
                  >
                    {isActive ? <Eye size={12} /> : <EyeOff size={12} />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    return (
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <div className="space-y-3">
          {categoryGroups.map((group) => (
            <section
              key={group.categoryKey}
              ref={(node) => { categorySectionRefs.current[group.categoryKey] = node; }}
              className="space-y-1"
            >
              <div className="label-mono px-1 mb-1">{group.categoryMeta?.label ?? group.categoryKey}</div>
              {group.widgets.map((widget) => {
                const isActive = activeWidgetSet.has(widget.id);
                const isVisible = visibleWidgetId === widget.id;
                const color = CATEGORY_COLORS[widget.category] || '#7c5cfc';

                return (
                  <div
                    key={widget.id}
                    className={`flex items-center gap-2 rounded-lg px-2 py-1.5 transition-all duration-150 ${
                      isActive ? 'opacity-100' : 'opacity-40'
                    } ${isVisible ? '' : 'hover:bg-elevated'}`}
                    style={isVisible ? { background: `${color}10`, borderLeft: `2px solid ${color}` } : { borderLeft: '2px solid transparent' }}
                  >
                    <button
                      type="button"
                      className={`flex-1 text-left min-w-0 ${isActive ? 'cursor-pointer' : 'cursor-default'}`}
                      onClick={() => navigateToWidget(widget.id)}
                      disabled={!isActive}
                      title={isActive ? `Scroll to ${widget.title}` : `${widget.title} is hidden`}
                    >
                      <div className="truncate text-[11px] font-medium text-foreground">{widget.title}</div>
                      <div className="truncate text-[9px] text-muted mt-0.5">{widget.description}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWidget?.(widget.id)}
                      className={`shrink-0 rounded-md p-1 transition-colors ${
                        isActive ? 'text-accent hover:bg-accent-muted' : 'text-muted hover:text-accent'
                      }`}
                      title={isActive ? `Hide ${widget.title}` : `Show ${widget.title}`}
                    >
                      {isActive ? <Eye size={13} /> : <EyeOff size={13} />}
                    </button>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      </div>
    );
  };

  /* ── Footer ── */
  const renderFooter = (collapsed) => {
    const LockIcon = isLocked ? Lock : Unlock;
    return (
      <div className={`border-t ${collapsed ? 'px-2 py-2' : 'px-3 py-2'}`} style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLock}
            className={`btn btn-sm flex-1 ${
              isLocked ? 'btn-ghost' : 'btn-secondary'
            } ${collapsed ? '!p-1.5 justify-center' : ''}`}
            title={isLocked ? 'Unlock layout' : 'Lock layout'}
          >
            <LockIcon size={13} />
            {!collapsed && <span className="text-[11px]">{isLocked ? 'Locked' : 'Editing'}</span>}
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsMenuOpen((c) => !c)}
              className="btn-icon !w-7 !h-7"
              aria-label="Menu"
            >
              <MoreVertical size={13} />
            </button>
            {isMenuOpen && (
              <div className="absolute bottom-8 right-0 w-36 glass p-1 shadow-xl z-10">
                <button
                  type="button"
                  onClick={() => { onResetLayout?.(); setIsMenuOpen(false); }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] text-foreground transition-colors hover:bg-elevated"
                >
                  Reset Layout
                  <ChevronRight size={11} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  /* ── Shell ── */
  const renderShell = (collapsed) => (
    <div
      className={`flex h-full flex-col border-r transition-all duration-200 ${
        collapsed ? 'w-14' : 'w-[220px]'
      }`}
      style={{ background: 'rgba(8, 12, 20, 0.95)', borderColor: 'var(--color-border)' }}
    >
      <div className={`border-b ${collapsed ? 'px-2 py-2' : 'px-3 py-2.5'}`} style={{ borderColor: 'var(--color-border)' }}>
        <div className="flex items-center justify-between">
          {!collapsed && <span className="label-mono">Dashboard</span>}
          <button
            type="button"
            onClick={() => onToggleCollapse?.()}
            className="btn-icon !w-7 !h-7"
            aria-label={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
          </button>
        </div>
      </div>
      {renderCategoryNav(collapsed)}
      {renderWidgetList(collapsed)}
      {renderFooter(collapsed)}
    </div>
  );

  return (
    <>
      {/* Mobile trigger */}
      <button
        type="button"
        onClick={() => setIsMobileOpen(true)}
        className="fixed left-3 top-[6.5rem] z-40 btn-icon md:hidden"
        aria-label="Open sidebar"
      >
        <Menu size={16} />
      </button>

      {/* Desktop sidebar */}
      <aside className="fixed bottom-0 left-0 top-[6.25rem] z-40 hidden md:block">
        {renderShell(isCollapsed)}
      </aside>

      {/* Mobile overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setIsMobileOpen(false)}
            aria-label="Close"
          />
          <div className="absolute bottom-0 left-0 top-[6.25rem] flex w-64 flex-col border-r bg-canvas shadow-2xl" style={{ borderColor: 'var(--color-border)' }}>
            <div className="border-b px-3 py-2.5" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center justify-between">
                <span className="label-mono">Dashboard</span>
                <button type="button" onClick={() => setIsMobileOpen(false)} className="btn-icon !w-7 !h-7">
                  <X size={13} />
                </button>
              </div>
            </div>
            {renderCategoryNav(false)}
            {renderWidgetList(false)}
            {renderFooter(false)}
          </div>
        </div>
      )}
    </>
  );
}
