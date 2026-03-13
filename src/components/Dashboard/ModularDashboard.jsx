import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Responsive, WidthProvider } from 'react-grid-layout/legacy';
import useLayoutPersistence from '../../hooks/useLayoutPersistence';
import { WIDGETS } from '../../utils/widgetRegistry';
import WidgetWrapper from './WidgetWrapper';
import DashboardSidebar from './DashboardSidebar';
import ComplianceStatusPanel from './ComplianceStatusPanel';
import V2PortfolioPanel from './V2PortfolioPanel';
import VestingTracker from './VestingTracker';
import AggregateLockView from './AggregateLockView';
import FoundationReportPanel from './FoundationReportPanel';
import PCCPositionPanel from './PCCPositionPanel';
import YieldOverviewPanel from './YieldOverviewPanel';
import AdapterStatusPanel from './AdapterStatusPanel';
import LoanPositionPanel from './LoanPositionPanel';
import LoanMarketPanel from './LoanMarketPanel';
import LiquidationRiskPanel from './LiquidationRiskPanel';
import SystemOverviewPanel from './SystemOverviewPanel';
import RiskDashboardPanel from './RiskDashboardPanel';
import FoundationSyncPanel from './FoundationSyncPanel';

const ResponsiveGridLayout = WidthProvider(Responsive);

const ROW_HEIGHT = 70;
const MARGIN_Y = 10;

const SIDEBAR_STORAGE_KEY = 'helix-sidebar-collapsed';

function getInitialSidebarCollapsed() {
  if (typeof window === 'undefined') return false;
  try {
    const v = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (v === null) return window.innerWidth < 768;
    return v === 'true';
  } catch {
    return false;
  }
}

const COMPONENT_MAP = {
  ComplianceStatusPanel,
  V2PortfolioPanel,
  VestingTracker,
  AggregateLockView,
  FoundationReportPanel,
  PCCPositionPanel,
  YieldOverviewPanel,
  AdapterStatusPanel,
  LoanPositionPanel,
  LoanMarketPanel,
  LiquidationRiskPanel,
  SystemOverviewPanel,
  RiskDashboardPanel,
  FoundationSyncPanel,
};

function createPlaceholderComponent(widgetId) {
  return function Placeholder() {
    return (
      <div className="flex items-center justify-center h-full text-muted text-[11px] font-mono">
        {widgetId} — coming soon
      </div>
    );
  };
}

function pxToGridH(px) {
  return Math.max(2, Math.ceil((px + MARGIN_Y) / (ROW_HEIGHT + MARGIN_Y)));
}

export default function ModularDashboard({ role }) {
  const {
    layouts,
    isLocked,
    setIsLocked,
    onLayoutChange,
    resetLayout,
    addWidget,
    removeWidget,
    updateWidgetHeight,
  } = useLayoutPersistence(role);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(getInitialSidebarCollapsed);
  const measuredHeights = useRef({});

  // Clear cached measurements on window resize (zoom) so widgets re-measure
  useEffect(() => {
    const handleResize = () => {
      measuredHeights.current = {};
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleContentResize = useCallback(
    (widgetId, heightPx) => {
      const neededH = pxToGridH(heightPx);
      const prev = measuredHeights.current[widgetId];
      if (prev === neededH) return;
      measuredHeights.current[widgetId] = neededH;
      if (updateWidgetHeight) {
        updateWidgetHeight(widgetId, neededH);
      }
    },
    [updateWidgetHeight]
  );

  const activeWidgetIds = Array.isArray(layouts?.lg)
    ? layouts.lg.map((item) => item.i)
    : [];

  const handleToggleWidget = (id) => {
    if (activeWidgetIds.includes(id)) removeWidget(id);
    else addWidget(id);
  };

  return (
    <div className="flex min-h-0 flex-1">
      <DashboardSidebar
        activeWidgets={activeWidgetIds}
        onToggleWidget={handleToggleWidget}
        isLocked={isLocked}
        onToggleLock={() => setIsLocked((prev) => !prev)}
        onResetLayout={resetLayout}
        role={role}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
      />
      <div
        className={`min-w-0 flex-1 transition-all duration-200 ${
          sidebarCollapsed ? 'ml-14' : 'ml-[220px]'
        }`}
      >
        <ResponsiveGridLayout
          layouts={layouts}
          breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 0 }}
          cols={{ lg: 12, md: 10, sm: 6, xs: 1 }}
          rowHeight={ROW_HEIGHT}
          isDraggable={!isLocked}
          isResizable={!isLocked}
          onLayoutChange={onLayoutChange}
          draggableHandle=".widget-drag-handle"
          compactType="vertical"
          margin={[MARGIN_Y, MARGIN_Y]}
        >
          {activeWidgetIds.map((widgetId) => {
            const widget = WIDGETS[widgetId];
            const Component = widget?.component ? COMPONENT_MAP[widget.component] : undefined;

            if (!widget || !Component) {
              const Placeholder = createPlaceholderComponent(widgetId);
              return (
                <div key={widgetId}>
                  <WidgetWrapper
                    widgetId={widgetId}
                    component={Placeholder}
                    title={widget?.title || widgetId}
                    category={widget?.category}
                    isLocked={isLocked}
                    onRemove={() => removeWidget(widgetId)}
                    onContentResize={handleContentResize}
                  />
                </div>
              );
            }

            return (
              <div key={widgetId}>
                <WidgetWrapper
                  widgetId={widgetId}
                  component={Component}
                  title={widget.title}
                  category={widget.category}
                  isLocked={isLocked}
                  onRemove={() => removeWidget(widgetId)}
                  onContentResize={handleContentResize}
                />
              </div>
            );
          })}
        </ResponsiveGridLayout>
      </div>
    </div>
  );
}
