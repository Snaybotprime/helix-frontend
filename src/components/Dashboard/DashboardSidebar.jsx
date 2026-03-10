import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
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
} from 'lucide-react';
import { WIDGETS, WIDGET_CATEGORIES } from '../../utils/widgetRegistry';

const STORAGE_KEY = 'helix-sidebar-collapsed';

const CATEGORY_ICONS = {
  compliance: Shield,
  lending: Coins,
  yield: TrendingUp,
  protocol: Server,
};

const CATEGORY_ACCENT_CLASSES = {
  compliance: 'border-l-emerald-500',
  lending: 'border-l-blue-400',
  yield: 'border-l-amber-400',
  protocol: 'border-l-violet-400',
};

const CATEGORY_HIGHLIGHT_CLASSES = {
  compliance: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40',
  lending: 'bg-blue-400/10 text-blue-300 border-blue-400/40',
  yield: 'bg-amber-400/10 text-amber-200 border-amber-400/40',
  protocol: 'bg-violet-400/10 text-violet-300 border-violet-400/40',
};

const CATEGORY_ICON_BUTTON_BASE =
  'flex items-center gap-3 rounded-lg border px-3 py-2 transition-all duration-200';

const WIDGET_LABEL_BUTTON_BASE =
  'min-w-0 flex-1 rounded-md px-3 py-2 text-left transition-colors duration-200';

const WIDGET_TOGGLE_BUTTON_BASE =
  'shrink-0 rounded-md p-2 transition-colors duration-200';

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
      if (!groups[widget.category]) {
        groups[widget.category] = [];
      }

      groups[widget.category].push(widget);
    });

    return Object.entries(groups)
      .sort((left, right) => {
        const leftOrder = WIDGET_CATEGORIES[left[0]]?.order ?? 0;
        const rightOrder = WIDGET_CATEGORIES[right[0]]?.order ?? 0;
        return leftOrder - rightOrder;
      })
      .map(([categoryKey, widgets]) => ({
        categoryKey,
        categoryMeta: WIDGET_CATEGORIES[categoryKey],
        widgets,
      }));
  }, [role]);

  useEffect(() => {
    if (!categoryGroups.length) {
      setSelectedCategory(null);
      return;
    }

    const hasSelectedCategory = categoryGroups.some(
      (group) => group.categoryKey === selectedCategory
    );

    if (!hasSelectedCategory) {
      setSelectedCategory(categoryGroups[0].categoryKey);
    }
  }, [categoryGroups, selectedCategory]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, String(isCollapsed));
    } catch (error) {
      // Ignore persistence failures and keep the current in-memory state.
    }

    return undefined;
  }, [isCollapsed]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsMobileOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    if (!isMenuOpen) {
      return undefined;
    }

    const handlePointerDown = (event) => {
      if (!menuRef.current || menuRef.current.contains(event.target)) {
        return;
      }

      setIsMenuOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const observedElements = activeWidgets
      .map((widgetId) => document.getElementById(widgetId))
      .filter(Boolean);

    if (!observedElements.length) {
      setVisibleWidgetId(null);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntries = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => right.intersectionRatio - left.intersectionRatio);

        if (visibleEntries[0]) {
          setVisibleWidgetId(visibleEntries[0].target.id);
        }
      },
      {
        threshold: [0.25, 0.5, 0.75],
        rootMargin: '-120px 0px -35% 0px',
      }
    );

    observedElements.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
    };
  }, [activeWidgets]);

  const selectedCategoryGroup = useMemo(
    () =>
      categoryGroups.find((group) => group.categoryKey === selectedCategory) ??
      categoryGroups[0] ??
      null,
    [categoryGroups, selectedCategory]
  );

  const navigateToWidget = (widgetId) => {
    if (!activeWidgetSet.has(widgetId) || typeof document === 'undefined') {
      return;
    }

    document
      .getElementById(widgetId)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsMobileOpen(false);
    }
  };

  const toggleWidget = (widgetId) => {
    onToggleWidget?.(widgetId);
  };

  const jumpToCategory = (categoryKey) => {
    setSelectedCategory(categoryKey);

    if (isCollapsed) {
      return;
    }

    categorySectionRefs.current[categoryKey]?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const renderExpandedWidgetRow = (widget) => {
    const isActive = activeWidgetSet.has(widget.id);
    const isVisible = visibleWidgetId === widget.id;
    const rowClasses = [
      'flex items-center gap-2 rounded-lg border border-transparent border-l-2 bg-panel/70 transition-all duration-200',
      isActive ? 'opacity-100' : 'opacity-50',
      isVisible
        ? CATEGORY_HIGHLIGHT_CLASSES[widget.category]
        : 'hover:border-border',
      !isVisible ? CATEGORY_ACCENT_CLASSES[widget.category] : '',
    ]
      .filter(Boolean)
      .join(' ');
    const labelClasses = [
      WIDGET_LABEL_BUTTON_BASE,
      isActive ? 'cursor-pointer text-foreground' : 'cursor-default text-muted',
      isVisible ? 'text-accent' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const toggleClasses = [
      WIDGET_TOGGLE_BUTTON_BASE,
      isActive
        ? 'text-accent hover:bg-accent/10'
        : 'text-muted hover:text-accent hover:bg-panel',
    ].join(' ');
    const VisibilityIcon = isActive ? Eye : EyeOff;

    return (
      <div key={widget.id} className={rowClasses}>
        <button
          type="button"
          className={labelClasses}
          onClick={() => navigateToWidget(widget.id)}
          disabled={!isActive}
          title={isActive ? `Scroll to ${widget.title}` : `${widget.title} is hidden`}
        >
          <div className="truncate text-sm font-medium">{widget.title}</div>
          <div className="mt-1 truncate text-[11px] text-muted">
            {widget.description}
          </div>
        </button>
        <button
          type="button"
          className={toggleClasses}
          onClick={() => toggleWidget(widget.id)}
          aria-label={isActive ? `Hide ${widget.title}` : `Show ${widget.title}`}
          title={isActive ? `Hide ${widget.title}` : `Show ${widget.title}`}
        >
          <VisibilityIcon size={16} />
        </button>
      </div>
    );
  };

  const renderCollapsedWidgetRow = (widget) => {
    const isActive = activeWidgetSet.has(widget.id);
    const isVisible = visibleWidgetId === widget.id;
    const VisibilityIcon = isActive ? Eye : EyeOff;
    const compactRowClasses = [
      'flex items-center justify-between gap-1 rounded-lg border border-transparent border-l-2 px-1.5 py-1',
      isActive ? 'opacity-100' : 'opacity-50',
      isVisible
        ? CATEGORY_HIGHLIGHT_CLASSES[widget.category]
        : 'hover:border-border',
      !isVisible ? CATEGORY_ACCENT_CLASSES[widget.category] : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div key={widget.id} className={compactRowClasses}>
        <button
          type="button"
          className={`flex h-7 w-7 items-center justify-center rounded-md text-[11px] font-semibold uppercase ${
            isActive ? 'text-foreground hover:bg-panel' : 'text-muted'
          }`}
          onClick={() => navigateToWidget(widget.id)}
          disabled={!isActive}
          title={widget.title}
        >
          {widget.title.slice(0, 1)}
        </button>
        <button
          type="button"
          className={`flex h-7 w-7 items-center justify-center rounded-md ${
            isActive
              ? 'text-accent hover:bg-accent/10'
              : 'text-muted hover:text-accent hover:bg-panel'
          }`}
          onClick={() => toggleWidget(widget.id)}
          aria-label={isActive ? `Hide ${widget.title}` : `Show ${widget.title}`}
          title={isActive ? `Hide ${widget.title}` : `Show ${widget.title}`}
        >
          <VisibilityIcon size={15} />
        </button>
      </div>
    );
  };

  const renderCategoryNavigation = (collapsed) => (
    <div className={`border-b border-border ${collapsed ? 'px-2 py-3' : 'p-3'}`}>
      <div className={`flex ${collapsed ? 'flex-col gap-2' : 'flex-col gap-2'}`}>
        {categoryGroups.map((group) => {
          const Icon = CATEGORY_ICONS[group.categoryKey] || Shield;
          const isSelected = selectedCategory === group.categoryKey;
          const buttonClasses = [
            CATEGORY_ICON_BUTTON_BASE,
            collapsed ? 'justify-center px-0 py-2' : 'justify-between',
            isSelected
              ? CATEGORY_HIGHLIGHT_CLASSES[group.categoryKey]
              : 'border-border text-muted hover:border-accent/40 hover:text-accent',
          ].join(' ');

          return (
            <button
              key={group.categoryKey}
              type="button"
              className={buttonClasses}
              onClick={() => jumpToCategory(group.categoryKey)}
              title={group.categoryMeta?.label ?? group.categoryKey}
            >
              <div className={`flex items-center ${collapsed ? '' : 'gap-3'}`}>
                <Icon size={16} />
                {!collapsed && (
                  <span className="text-sm font-medium">
                    {group.categoryMeta?.label ?? group.categoryKey}
                  </span>
                )}
              </div>
              {!collapsed && (
                <span className="text-[11px] font-mono text-muted">
                  {group.widgets.length}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderWidgetList = (collapsed) => {
    if (!categoryGroups.length) {
      return (
        <div className="flex-1 px-3 py-4 text-xs font-mono text-muted">
          No widgets available.
        </div>
      );
    }

    if (collapsed) {
      return (
        <div className="flex-1 overflow-y-auto px-1 py-3">
          <div className="space-y-2">
            {(selectedCategoryGroup?.widgets ?? []).map(renderCollapsedWidgetRow)}
          </div>
        </div>
      );
    }

    return (
      <div className="flex-1 overflow-y-auto px-3 py-3">
        <div className="space-y-4">
          {categoryGroups.map((group) => (
            <section
              key={group.categoryKey}
              ref={(node) => {
                categorySectionRefs.current[group.categoryKey] = node;
              }}
              className="space-y-2"
            >
              <div className="px-1 text-[11px] font-mono uppercase tracking-wider text-muted">
                {group.categoryMeta?.label ?? group.categoryKey}
              </div>
              <div className="space-y-2">
                {group.widgets.map(renderExpandedWidgetRow)}
              </div>
            </section>
          ))}
        </div>
      </div>
    );
  };

  const renderFooter = (collapsed) => {
    const LockIcon = isLocked ? Lock : Unlock;

    return (
      <div className={`border-t border-border ${collapsed ? 'px-2 py-3' : 'p-3'}`}>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleLock}
            className={`flex items-center rounded-lg border transition-colors ${
              collapsed
                ? 'h-10 w-10 justify-center border-border text-muted hover:border-accent hover:text-accent'
                : isLocked
                  ? 'flex-1 gap-3 border-border px-3 py-2 text-muted hover:border-accent hover:text-accent'
                  : 'flex-1 gap-3 border-accent bg-accent/10 px-3 py-2 text-accent'
            }`}
            title={isLocked ? 'Layout locked' : 'Layout unlocked'}
          >
            <LockIcon size={16} />
            {!collapsed && (
              <span className="text-sm font-medium">
                {isLocked ? 'Layout Locked' : 'Layout Unlocked'}
              </span>
            )}
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsMenuOpen((current) => !current)}
              className={`rounded-lg border border-border text-muted transition-colors hover:border-accent hover:text-accent ${
                collapsed
                  ? 'flex h-10 w-10 items-center justify-center'
                  : 'flex h-10 w-10 items-center justify-center'
              }`}
              aria-label="Open sidebar menu"
            >
              <MoreVertical size={16} />
            </button>

            {isMenuOpen && (
              <div className="absolute bottom-12 right-0 w-44 rounded-lg border border-border bg-panel p-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    onResetLayout?.();
                    setIsMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-canvas"
                >
                  <span>Reset Layout</span>
                  <ChevronRight size={14} />
                </button>
                {!collapsed && (
                  <div className="px-3 pb-2 pt-1 text-[11px] font-mono uppercase tracking-wider text-muted">
                    Density: standard
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderSidebarShell = (collapsed) => (
    <div
      className={`flex h-full flex-col border-r border-border bg-canvas/95 backdrop-blur transition-all duration-200 ${
        collapsed ? 'w-14' : 'w-56'
      }`}
    >
      <div className={`border-b border-border ${collapsed ? 'px-2 py-3' : 'p-3'}`}>
        <div className="flex items-center justify-between gap-2">
          {!collapsed && (
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-muted">
                Dashboard
              </div>
              <div className="text-sm font-medium text-foreground">
                Widget Sidebar
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => onToggleCollapse?.()}
            className={`rounded-lg border border-border text-muted transition-colors hover:border-accent hover:text-accent ${
              collapsed
                ? 'flex h-10 w-10 items-center justify-center'
                : 'flex h-10 w-10 items-center justify-center'
            }`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
      </div>
      {renderCategoryNavigation(collapsed)}
      {renderWidgetList(collapsed)}
      {renderFooter(collapsed)}
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setIsMobileOpen(true)}
        className="fixed left-4 top-24 z-40 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-panel text-muted shadow-lg transition-colors hover:border-accent hover:text-accent md:hidden"
        aria-label="Open dashboard sidebar"
      >
        <Menu size={18} />
      </button>

      <aside className="fixed bottom-0 left-0 top-24 z-40 hidden md:block">
        {renderSidebarShell(isCollapsed)}
      </aside>

      {isMobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            onClick={() => setIsMobileOpen(false)}
            aria-label="Close dashboard sidebar"
          />
          <div className="absolute bottom-0 left-0 top-24 flex w-72 flex-col border-r border-border bg-canvas shadow-2xl">
            <div className="border-b border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-muted">
                    Dashboard
                  </div>
                  <div className="text-sm font-medium text-foreground">
                    Widget Sidebar
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted transition-colors hover:border-accent hover:text-accent"
                  aria-label="Close sidebar"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            {renderCategoryNavigation(false)}
            {renderWidgetList(false)}
            {renderFooter(false)}
          </div>
        </div>
      )}
    </>
  );
}
