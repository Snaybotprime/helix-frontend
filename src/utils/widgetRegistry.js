const createWidget = (
  id,
  title,
  component,
  category,
  roles,
  defaultLayout,
  description
) => ({
  id,
  title,
  component,
  category,
  roles,
  defaultLayout,
  description,
});

const cloneLayoutItems = (layout = []) => layout.map((item) => ({ ...item }));

export const WIDGETS = {
  overview: createWidget(
    'overview',
    'Compliance Overview',
    'ComplianceStatusPanel',
    'compliance',
    ['sv', 'operator'],
    { w: 12, h: 4, minW: 6, minH: 3 },
    'High-level compliance posture and portfolio status.'
  ),
  lockMintPortfolio: createWidget(
    'lockMintPortfolio',
    'Lock & Mint Portfolio',
    'V2PortfolioPanel',
    'compliance',
    ['sv'],
    { w: 6, h: 4, minW: 4, minH: 3 },
    'Track lock-and-mint positions, balances, and utilization.'
  ),
  vestingTracker: createWidget(
    'vestingTracker',
    'Vesting Tracker',
    'VestingTracker',
    'compliance',
    ['sv'],
    { w: 6, h: 4, minW: 4, minH: 3 },
    'Monitor vesting schedules and upcoming unlock events.'
  ),
  aggregateLockView: createWidget(
    'aggregateLockView',
    'Aggregate Lock View',
    'AggregateLockView',
    'compliance',
    ['sv'],
    { w: 6, h: 3, minW: 4, minH: 2 },
    'Summarize lock exposure across all compliance tiers.'
  ),
  foundationReport: createWidget(
    'foundationReport',
    'Foundation Report',
    'FoundationReportPanel',
    'compliance',
    ['sv'],
    { w: 6, h: 3, minW: 4, minH: 2 },
    'Review foundation-facing reporting and compliance outputs.'
  ),
  pccPosition: createWidget(
    'pccPosition',
    'pCC Position',
    'PCCPositionPanel',
    'yield',
    ['sv'],
    { w: 6, h: 4, minW: 4, minH: 3 },
    'Inspect pCC balances, deployment, and current exposure.'
  ),
  yieldOverview: createWidget(
    'yieldOverview',
    'Yield Overview',
    'YieldOverviewPanel',
    'yield',
    ['sv'],
    { w: 6, h: 3, minW: 4, minH: 2 },
    'View strategy performance, yield sources, and trendlines.'
  ),
  adapterStatus: createWidget(
    'adapterStatus',
    'Adapter Status',
    'AdapterStatusPanel',
    'yield',
    ['sv'],
    { w: 6, h: 3, minW: 4, minH: 2 },
    'Check adapter health, routing state, and sync status.'
  ),
  loanPosition: createWidget(
    'loanPosition',
    'Loan Position',
    'LoanPositionPanel',
    'lending',
    ['sv'],
    { w: 6, h: 3, minW: 4, minH: 2 },
    'Inspect active loan balances, rates, and collateral.'
  ),
  loanMarket: createWidget(
    'loanMarket',
    'Loan Market',
    'LoanMarketPanel',
    'lending',
    ['sv'],
    { w: 6, h: 3, minW: 4, minH: 2 },
    'Browse loan opportunities and current market conditions.'
  ),
  liquidationRisk: createWidget(
    'liquidationRisk',
    'Liquidation Risk',
    'LiquidationRiskPanel',
    'lending',
    ['sv'],
    { w: 6, h: 3, minW: 4, minH: 2 },
    'Surface liquidation thresholds and nearest risk events.'
  ),
  systemOverview: createWidget(
    'systemOverview',
    'System Overview',
    'SystemOverviewPanel',
    'protocol',
    ['operator'],
    { w: 12, h: 5, minW: 6, minH: 3 },
    'Track protocol-wide health, throughput, and system posture.'
  ),
  riskDashboard: createWidget(
    'riskDashboard',
    'Risk Dashboard',
    'RiskDashboardPanel',
    'protocol',
    ['operator'],
    { w: 6, h: 4, minW: 4, minH: 3 },
    'Review operator-facing risk metrics and alerts.'
  ),
  foundationSync: createWidget(
    'foundationSync',
    'Foundation Sync',
    'FoundationSyncPanel',
    'protocol',
    ['operator'],
    { w: 6, h: 4, minW: 4, minH: 3 },
    'Monitor sync status between protocol state and foundation systems.'
  ),
  adapterManagement: createWidget(
    'adapterManagement',
    'Adapter Management',
    'AdapterManagementPanel',
    'protocol',
    ['operator'],
    { w: 6, h: 3, minW: 4, minH: 2 },
    'Control adapter configuration and operational readiness.'
  ),
};

export const WIDGET_CATEGORIES = {
  compliance: { label: 'Compliance', order: 1 },
  lending: { label: 'Lending', order: 2 },
  yield: { label: 'Yield', order: 3 },
  protocol: { label: 'Protocol', order: 4 },
};

const createLayoutItem = (widgetId, x, y) => {
  const widget = WIDGETS[widgetId];

  return {
    i: widgetId,
    x,
    y,
    w: widget.defaultLayout.w,
    h: widget.defaultLayout.h,
    minW: widget.defaultLayout.minW,
    minH: widget.defaultLayout.minH,
  };
};

export const DEFAULT_LAYOUTS = {
  sv: [
    { i: 'overview', x: 0, y: 0, w: 12, h: 5, minW: WIDGETS.overview.defaultLayout.minW, minH: WIDGETS.overview.defaultLayout.minH },
    { i: 'lockMintPortfolio', x: 0, y: 5, w: 6, h: 4, minW: WIDGETS.lockMintPortfolio.defaultLayout.minW, minH: WIDGETS.lockMintPortfolio.defaultLayout.minH },
    { i: 'vestingTracker', x: 6, y: 5, w: 6, h: 4, minW: WIDGETS.vestingTracker.defaultLayout.minW, minH: WIDGETS.vestingTracker.defaultLayout.minH },
    { i: 'pccPosition', x: 0, y: 9, w: 6, h: 4, minW: WIDGETS.pccPosition.defaultLayout.minW, minH: WIDGETS.pccPosition.defaultLayout.minH },
    { i: 'aggregateLockView', x: 6, y: 9, w: 6, h: 3, minW: WIDGETS.aggregateLockView.defaultLayout.minW, minH: WIDGETS.aggregateLockView.defaultLayout.minH },
    { i: 'loanMarket', x: 0, y: 13, w: 6, h: 3, minW: WIDGETS.loanMarket.defaultLayout.minW, minH: WIDGETS.loanMarket.defaultLayout.minH },
    { i: 'loanPosition', x: 6, y: 13, w: 6, h: 3, minW: WIDGETS.loanPosition.defaultLayout.minW, minH: WIDGETS.loanPosition.defaultLayout.minH },
    { i: 'liquidationRisk', x: 0, y: 16, w: 6, h: 2, minW: WIDGETS.liquidationRisk.defaultLayout.minW, minH: WIDGETS.liquidationRisk.defaultLayout.minH },
    { i: 'foundationReport', x: 6, y: 16, w: 6, h: 3, minW: WIDGETS.foundationReport.defaultLayout.minW, minH: WIDGETS.foundationReport.defaultLayout.minH },
    { i: 'yieldOverview', x: 0, y: 18, w: 6, h: 2, minW: WIDGETS.yieldOverview.defaultLayout.minW, minH: WIDGETS.yieldOverview.defaultLayout.minH },
    { i: 'adapterStatus', x: 6, y: 19, w: 6, h: 2, minW: WIDGETS.adapterStatus.defaultLayout.minW, minH: WIDGETS.adapterStatus.defaultLayout.minH },
  ],
  operator: [
    createLayoutItem('systemOverview', 0, 0),
    createLayoutItem('riskDashboard', 0, 5),
    createLayoutItem('foundationSync', 6, 5),
  ],
};

export const getDefaultLayout = (role) =>
  cloneLayoutItems(DEFAULT_LAYOUTS[role] ?? DEFAULT_LAYOUTS.sv);

export const getWidgetComponent = (widgetId) =>
  WIDGETS[widgetId]?.component ?? null;
