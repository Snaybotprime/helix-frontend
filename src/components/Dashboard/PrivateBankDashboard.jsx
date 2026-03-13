import { useState, useCallback } from 'react';

// ── Real Hooks ──
import { useComplianceData } from '../../hooks/useComplianceData';
import { usePCCData } from '../../hooks/usePCCData';
import { useVestingData } from '../../hooks/useVestingData';
import { useAggregateLockData } from '../../hooks/useAggregateLockData';
import { useYieldData } from '../../hooks/useYieldData';
import { useAdapterData } from '../../hooks/useAdapterData';
import { useRiskData } from '../../hooks/useRiskData';
import { useHelixData } from '../../context/HelixDataContext';
import useLoanData from '../../hooks/useLoanData';
import useLoanMarketData from '../../hooks/useLoanMarketData';

// ── Real Modals ──
import ComplianceDepositModal from './ComplianceDepositModal';
import WithdrawModal from './WithdrawModal';
import MintPCCModal from './MintPCCModal';
import BurnPCCModal from './BurnPCCModal';
import BorrowModal from './BorrowModal';
import RepayModal from './RepayModal';
import LendModal from './LendModal';
import UnlockModal from './UnlockModal';
import ComplianceExportModal from './ComplianceExportModal';

/*
 * ═══════════════════════════════════════════════════════════════
 * PRIVATE BANK DASHBOARD
 * Cream, gold, charcoal. Playfair Display serif titles.
 * DM Sans body. 16px radius. Card-based. Generous whitespace.
 * ═══════════════════════════════════════════════════════════════
 */

const GOLD = '#B89B6A';
const DARK = '#2C2417';
const SEC = '#8B7355';
const MUT = '#B0A898';
const GREEN = '#7CB87C';
const RED = '#C47A5A';
const PURPLE = '#8B6AAE';
const BDR = '#E0D9CD';
const PANEL = '#FDFBF7';

const fmt = (n, d = 2) => {
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString(undefined, { maximumFractionDigits: d }) : '—';
};

// ── Primitives ──
const Card = ({ title, subtitle, accent, action, actionLabel, onAction, span = 1, children }) => (
  <div style={{ background: PANEL, borderRadius: 16, border: `1px solid ${BDR}`, padding: 24, gridColumn: `span ${span}`, position: 'relative', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
    {accent && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: accent, borderRadius: '16px 16px 0 0' }} />}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
      <div>
        <h3 style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: 17, fontWeight: 600, color: DARK, margin: 0, letterSpacing: -0.3 }}>{title}</h3>
        {subtitle && <p style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: MUT, margin: '3px 0 0', letterSpacing: 0.2 }}>{subtitle}</p>}
      </div>
      {action && (
        <button onClick={onAction} style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, fontWeight: 600, color: SEC, background: 'transparent', border: `1px solid ${BDR}`, borderRadius: 8, padding: '5px 14px', cursor: 'pointer', letterSpacing: 0.4, textTransform: 'uppercase', transition: 'all 0.2s' }}
          onMouseEnter={e => { e.currentTarget.style.background = SEC; e.currentTarget.style.color = PANEL; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = SEC; }}>
          {actionLabel}
        </button>
      )}
    </div>
    {children}
  </div>
);

const Metric = ({ label, value, unit, color = DARK, large }) => (
  <div>
    <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, fontWeight: 500, color: MUT, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 3 }}>{label}</div>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
      <span style={{ fontFamily: "'Playfair Display', Georgia, serif", fontSize: large ? 36 : 18, fontWeight: 700, color, letterSpacing: -0.5, lineHeight: 1 }}>{value}</span>
      {unit && <span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 11, color: MUT }}>{unit}</span>}
    </div>
  </div>
);

const Divider = () => <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${BDR}, transparent)`, margin: '14px 0' }} />;

const ProgressBar = ({ value, max = 100, color = GOLD }) => (
  <div style={{ height: 6, background: '#EDE8DF', borderRadius: 3, overflow: 'hidden' }}>
    <div style={{ height: '100%', width: `${Math.min((value / max) * 100, 100)}%`, background: color, borderRadius: 3, transition: 'width 0.6s ease' }} />
  </div>
);

const PBBtn = ({ label, primary, onClick, disabled }) => (
  <button onClick={onClick} disabled={disabled} style={{
    fontFamily: "'DM Sans', sans-serif", fontSize: 11, fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase',
    color: disabled ? MUT : primary ? PANEL : SEC,
    background: disabled ? 'transparent' : primary ? DARK : 'transparent',
    border: `1px solid ${disabled ? BDR : primary ? DARK : BDR}`,
    borderRadius: 8, padding: '8px 0', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1,
    flex: 1, transition: 'all 0.2s',
  }}>{label}</button>
);

const Loading = () => <div style={{ color: MUT, fontSize: 12, fontFamily: "'DM Sans', sans-serif", padding: 4 }}>Loading...</div>;
const Empty = ({ msg }) => <div style={{ color: SEC, fontSize: 12, fontFamily: "'DM Sans', sans-serif", padding: 4 }}>{msg}</div>;

// ══════════════════════════════════════════════════════════════
// PANELS
// ══════════════════════════════════════════════════════════════

function CompliancePanel({ onModal }) {
  const { complianceSummary: s, loading } = useComplianceData();
  if (loading) return <Loading />;
  if (!s) return <Empty msg="No compliance vault found. Deploy one to get started." />;
  const lockPct = (s.lockPercentage * 100).toFixed(1);
  const reqPct = (s.requiredPercentage * 100).toFixed(1);
  return (
    <>
      <div style={{ textAlign: 'center', marginBottom: 12 }}><Metric label="Locked Percentage" value={`${lockPct}%`} large /></div>
      <ProgressBar value={parseFloat(lockPct)} />
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5, fontSize: 10, color: MUT, fontFamily: "'DM Sans', sans-serif" }}>
        <span>0%</span><span style={{ color: GOLD, fontWeight: 600 }}>Tier {s.lockTier}: {reqPct}%</span><span>100%</span>
      </div>
      <Divider />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Metric label="Locked" value={fmt(s.lockedCC)} unit="CC" />
        <Metric label="Available" value={fmt(s.unlockedCC ?? 0)} unit="CC" />
        <Metric label="pCC Minted" value={fmt(s.pccMinted)} color={PURPLE} />
        <Metric label="Weight" value={`${s.weightMultiplier.toFixed(1)}×`} color={GREEN} />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <PBBtn label="Deposit" primary onClick={() => onModal('deposit')} />
        <PBBtn label="Withdraw" onClick={() => onModal('withdraw')} disabled={!s.unlockedCC || s.unlockedCC <= 0} />
      </div>
    </>
  );
}

function PCCPanel({ onModal }) {
  const { pccSummary: s, loading } = usePCCData();
  const { complianceSummary: cs } = useComplianceData();
  if (loading) return <Loading />;
  if (!s || (s.totalMinted === 0 && s.eligibleToMint === 0)) return <Empty msg="No pCC tokens. Lock CC to become eligible." />;
  return (
    <>
      <Metric label="Total Balance" value={fmt(s.totalMinted)} unit="pCC" large color={PURPLE} />
      {s.totalMinted > 0 && (
        <div style={{ margin: '14px 0' }}>
          <div style={{ display: 'flex', height: 24, borderRadius: 8, overflow: 'hidden', background: '#EDE8DF' }}>
            <div style={{ width: `${(s.totalPledged / s.totalMinted) * 100}%`, background: `linear-gradient(90deg, ${GOLD}, ${GOLD}cc)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: '#fff', fontFamily: "'DM Sans', sans-serif" }}>
              {((s.totalPledged / s.totalMinted) * 100).toFixed(0)}% Pledged
            </div>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: SEC, fontFamily: "'DM Sans', sans-serif" }}>
              {((s.totalFree / s.totalMinted) * 100).toFixed(0)}% Free
            </div>
          </div>
        </div>
      )}
      <Divider />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Metric label="Pledged" value={fmt(s.totalPledged)} />
        <Metric label="Free" value={fmt(s.totalFree)} color={GREEN} />
        <Metric label="Eligible to Mint" value={fmt(s.eligibleToMint)} color={GOLD} />
        <Metric label="Tokens" value={String(s.tokens.length)} />
      </div>
      {s.tokens.length > 0 && (
        <>
          <Divider />
          <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: MUT, marginBottom: 6 }}>Token Details</div>
          {s.tokens.map(t => (
            <div key={t.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '4px 0', borderBottom: `1px solid #EDE8DF`, fontFamily: "'DM Sans', sans-serif", fontSize: 12 }}>
              <span style={{ color: SEC, fontFamily: "'IBM Plex Mono', monospace", fontSize: 11 }}>{t.tokenId?.slice(0, 10) || '—'}</span>
              {t.pledged && <span style={{ fontSize: 10, padding: '1px 6px', background: `${GOLD}15`, color: GOLD, borderRadius: 4, fontWeight: 600 }}>Pledged</span>}
              <span style={{ fontWeight: 600, color: DARK }}>{fmt(t.amount)} pCC</span>
            </div>
          ))}
        </>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <PBBtn label="Borrow" primary onClick={() => onModal('borrow')} disabled={!cs || s.totalFree <= 0} />
        <PBBtn label="Redeem" onClick={() => onModal('burn')} disabled={s.totalMinted <= 0} />
      </div>
    </>
  );
}

function LoanPositionPanel_PB({ onModal }) {
  const { borrowedLoans, lentLoans, totalBorrowed, totalLent, totalInterestAccrued, loading, error } = useLoanData();
  if (loading) return <Loading />;
  if (error) return <Empty msg={error} />;
  if (borrowedLoans.length === 0 && lentLoans.length === 0) return <Empty msg="No active loans. Borrow against pCC or lend from the Market." />;
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
        <Metric label="Borrowed" value={fmt(totalBorrowed)} unit="CC" color={RED} />
        <Metric label="Lent" value={fmt(totalLent)} unit="CC" color={GREEN} />
        <Metric label="Interest" value={fmt(totalInterestAccrued)} unit="CC" />
      </div>
      <Divider />
      {borrowedLoans.map(l => (
        <div key={l.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: `1px solid #EDE8DF`, fontFamily: "'DM Sans', sans-serif", fontSize: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'baseline' }}>
            <span style={{ fontWeight: 600, color: DARK }}>{fmt(l.loanAmount)}</span>
            <span style={{ fontSize: 10, padding: '1px 6px', background: `${RED}12`, color: RED, borderRadius: 4, fontWeight: 600 }}>Borrowed</span>
            <span style={{ color: MUT, fontSize: 11 }}>{l.interestRateBps} bps</span>
            <span style={{ color: MUT, fontSize: 11 }}>{l.loanStatus}</span>
          </div>
          {!l.isClosed && <PBBtn label="Repay" onClick={() => onModal('repay', l)} />}
        </div>
      ))}
      {lentLoans.map(l => (
        <div key={l.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid #EDE8DF`, fontFamily: "'DM Sans', sans-serif", fontSize: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'baseline' }}>
            <span style={{ fontWeight: 600, color: DARK }}>{fmt(l.loanAmount)}</span>
            <span style={{ fontSize: 10, padding: '1px 6px', background: `${GREEN}12`, color: GREEN, borderRadius: 4, fontWeight: 600 }}>Lent</span>
            <span style={{ color: MUT, fontSize: 11 }}>{l.interestRateBps} bps</span>
          </div>
        </div>
      ))}
    </>
  );
}

function LoanMarketPanel_PB({ onModal }) {
  const { myRequests, fillableRequests, marketStats, loading, error } = useLoanMarketData();
  if (loading) return <Loading />;
  if (error) return <Empty msg={error} />;
  if (myRequests.length === 0 && fillableRequests.length === 0) return <Empty msg="No open requests." />;
  const stats = marketStats || {};
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12 }}>
        <Metric label="Open Requests" value={String(stats.totalOpenRequests ?? 0)} />
        <Metric label="Active Loans" value={String(stats.totalActiveLoans ?? 0)} />
        <Metric label="Avg Rate" value={Number.isFinite(stats.avgInterestRate) ? `${Math.round(stats.avgInterestRate)} bps` : '—'} />
      </div>
      {fillableRequests.length > 0 && (
        <>
          <Divider />
          <div style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, color: MUT, marginBottom: 6 }}>Available to Fill</div>
          {fillableRequests.map(r => (
            <div key={r.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: `1px solid #EDE8DF`, fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
                <span style={{ fontWeight: 600, color: DARK }}>{fmt(r.requestedAmount)}</span>
                <span style={{ color: GREEN }}>{r.maxInterestRateBps} bps</span>
                <span style={{ color: MUT }}>{r.requestedDurationDays}d</span>
              </div>
              <button onClick={() => onModal('lend', r)} style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 10, fontWeight: 600, padding: '4px 14px', background: DARK, color: PANEL, border: 'none', borderRadius: 6, cursor: 'pointer' }}>Lend</button>
            </div>
          ))}
        </>
      )}
    </>
  );
}

function VestingPanel({ onModal }) {
  const { vestingEntries, totalVesting, totalUnlocked, loading } = useVestingData();
  const { complianceSummary: cs } = useComplianceData();
  if (loading) return <Loading />;
  if (vestingEntries.length === 0) return <Empty msg="No active vesting schedules." />;
  return (
    <>
      <Metric label="Active Claims" value={String(vestingEntries.length)} large />
      <Divider />
      {vestingEntries.map(v => {
        const pct = v.totalAmount > 0 ? (v.cumulativeUnlocked / v.totalAmount) * 100 : 0;
        return (
          <div key={v.contractId} style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontFamily: "'DM Sans', sans-serif", marginBottom: 5 }}>
              <span style={{ fontWeight: 600, color: DARK }}>{fmt(v.totalAmount)} CC</span>
              <span style={{ color: MUT, fontSize: 11 }}>{fmt(v.dailyUnlockAmount)} CC/day</span>
              <span style={{ color: GOLD, fontWeight: 600 }}>{pct.toFixed(0)}%</span>
            </div>
            <ProgressBar value={pct} />
          </div>
        );
      })}
      <div style={{ marginTop: 8 }}>
        <PBBtn label="Initiate Unlock" onClick={() => onModal('unlock')} disabled={!cs?.lockedCC || cs.lockedCC <= 0} />
      </div>
    </>
  );
}

function AggregatePanel() {
  const { aggregateLock: a, loading } = useAggregateLockData();
  const { complianceSummary: cs } = useComplianceData();
  if (loading) return <Loading />;
  if (!a || a.vaultCount === 0) return <Empty msg="No lock data." />;
  const pct = (a.aggregatePercentage * 100).toFixed(1);
  return (
    <>
      <div style={{ textAlign: 'center', marginBottom: 12 }}><Metric label="Aggregate Lock" value={`${pct}%`} large /></div>
      <ProgressBar value={parseFloat(pct)} />
      <Divider />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Metric label="Total Locked" value={fmt(a.totalLocked)} unit="CC" />
        <Metric label="Total Earnings" value={fmt(a.totalEarnings)} unit="CC" />
      </div>
    </>
  );
}

function RiskPanel() {
  const { insuranceFund, loansAtRisk, insuranceFundHealthy, hasActiveRedirections, isLoading, error } = useRiskData();
  if (isLoading) return <Loading />;
  if (error) return <Empty msg={error} />;
  const fund = insuranceFund || {};
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', background: `${GREEN}15`, border: `2px solid ${GREEN}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Playfair Display', serif", fontSize: 16, fontWeight: 700, color: insuranceFundHealthy ? GREEN : RED }}>
          {insuranceFundHealthy ? 'A+' : '!'}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, fontFamily: "'DM Sans', sans-serif", color: DARK }}>{insuranceFundHealthy ? 'Low Risk' : 'Review Required'}</div>
          <div style={{ fontSize: 11, color: MUT, fontFamily: "'DM Sans', sans-serif" }}>{loansAtRisk?.length ? `${loansAtRisk.length} loan(s) approaching maturity` : 'All positions healthy'}</div>
        </div>
      </div>
      <Divider />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <Metric label="Insurance Fund" value={fmt(fund.fundBalance ?? 0)} unit="CC" />
        <Metric label="Coverage" value={fund.coverageRatio != null ? `${(fund.coverageRatio * 100).toFixed(1)}%` : '—'} />
      </div>
    </>
  );
}

function YieldPanel() {
  const { yieldSummary: y, loading } = useYieldData();
  if (loading) return <Loading />;
  if (!y || y.vaults.length === 0) return <Empty msg="No yield vaults." />;
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <Metric label="Total Deposited" value={fmt(y.totalDeposited, 4)} />
        <Metric label="Vaults" value={String(y.vaults.length)} />
      </div>
      <Divider />
      {y.vaults.map(v => (
        <div key={v.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: `1px solid #EDE8DF`, fontSize: 12, fontFamily: "'DM Sans', sans-serif" }}>
          <span style={{ fontWeight: 500, color: DARK }}>{v.asset || '—'}</span>
          <span style={{ color: DARK, fontFamily: "'IBM Plex Mono', monospace" }}>{fmt(v.depositedAmount, 4)}</span>
        </div>
      ))}
    </>
  );
}

function AdapterPanel() {
  const { adapterSummary: a, loading } = useAdapterData();
  if (loading) return <Loading />;
  if (!a || a.adapters.length === 0) return <Empty msg="No adapters." />;
  return (
    <>
      {a.adapters.map(ad => {
        const usage = ad.absoluteCap ? (ad.currentAllocation / ad.absoluteCap) * 100 : 0;
        return (
          <div key={ad.contractId} style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontFamily: "'DM Sans', sans-serif", marginBottom: 4 }}>
              <span style={{ fontWeight: 500, color: DARK }}>{ad.yieldSource || '—'}</span>
              <span style={{ color: DARK }}>{fmt(ad.currentAllocation, 4)}</span>
            </div>
            {ad.absoluteCap && <ProgressBar value={usage} color={usage > 80 ? RED : GOLD} />}
          </div>
        );
      })}
    </>
  );
}

function FoundationPanel({ onModal }) {
  const { complianceSummary: s, loading: cl } = useComplianceData();
  const { aggregateLock: a, loading: al } = useAggregateLockData();
  if (cl || al) return <Loading />;
  if (!s) return <Empty msg="No compliance data for reporting." />;
  const rows = [
    { k: 'SV PartyId', v: s.svPartyId || '—' }, { k: 'Lock Tier', v: `Tier ${s.lockTier}` },
    { k: 'Lock Percentage', v: `${(s.lockPercentage * 100).toFixed(1)}%` }, { k: 'Locked CC', v: fmt(s.lockedCC) },
    { k: 'Lifetime Earnings', v: fmt(s.lifetimeEarnings) }, { k: 'pCC Outstanding', v: fmt(s.pccMinted) },
    { k: 'Weight', v: `${s.weightMultiplier.toFixed(1)}×` },
    ...(a ? [{ k: 'Aggregate Lock', v: `${(a.aggregatePercentage * 100).toFixed(1)}%` }] : []),
  ];
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
      {rows.map(r => (
        <div key={r.k} style={{ padding: '10px 14px', background: '#F4F0E8', borderRadius: 8 }}>
          <div style={{ fontSize: 10, color: MUT, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 3, fontFamily: "'DM Sans', sans-serif" }}>{r.k}</div>
          <div style={{ fontSize: 14, fontWeight: 600, fontFamily: "'Playfair Display', serif", color: DARK }}>{r.v}</div>
        </div>
      ))}
    </div>
  );
}


// ══════════════════════════════════════════════════════════════
// MAIN EXPORT
// ══════════════════════════════════════════════════════════════
export default function PrivateBankDashboard() {
  const { refreshData } = useHelixData();
  const { complianceSummary } = useComplianceData();
  const { aggregateLock } = useAggregateLockData();
  const [modal, setModal] = useState({ type: null, data: null });

  const openModal = useCallback((type, data = null) => setModal({ type, data }), []);
  const closeModal = () => setModal({ type: null, data: null });
  const handleSuccess = async () => { closeModal(); await refreshData?.(); };

  return (
    <div style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700&family=DM+Sans:wght@300;400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 18 }}>
        <Card title="Lock Position" subtitle="CIP-0105 Compliance" accent={`linear-gradient(90deg, ${GOLD}, ${GOLD}88)`}>
          <CompliancePanel onModal={openModal} />
        </Card>
        <Card title="Promissory Canton Coin" subtitle="Liquidity Token Position" accent={`linear-gradient(90deg, ${PURPLE}, ${PURPLE}88)`}>
          <PCCPanel onModal={openModal} />
        </Card>
        <Card title="Loan Portfolio" subtitle="Active positions" accent={`linear-gradient(90deg, ${GREEN}, ${GREEN}88)`}>
          <LoanPositionPanel_PB onModal={openModal} />
        </Card>
        <Card title="Vesting Schedule" subtitle="Unlock claims & daily streams">
          <VestingPanel onModal={openModal} />
        </Card>
        <Card title="Market" subtitle="Available loan requests" action actionLabel="New Request" onAction={() => openModal('borrow')}>
          <LoanMarketPanel_PB onModal={openModal} />
        </Card>
        <Card title="Risk Assessment" subtitle="Portfolio health & insurance" accent={`linear-gradient(90deg, ${GREEN}, ${GOLD})`}>
          <RiskPanel />
        </Card>
        <Card title="Aggregate Lock" subtitle="Multi-wallet position">
          <AggregatePanel />
        </Card>
        <Card title="Yield Vaults" subtitle="Strategy performance">
          <YieldPanel />
        </Card>
        <Card title="Adapters" subtitle="Yield routing status">
          <AdapterPanel />
        </Card>
        <Card title="Foundation Compliance Report" subtitle="CIP-0105 Export" action actionLabel="Export" onAction={() => openModal('export')} span={3}>
          <FoundationPanel onModal={openModal} />
        </Card>
      </div>

      {/* ── Modals ── */}
      <ComplianceDepositModal isOpen={modal.type === 'deposit' || modal.type === 'lock'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} initialTab={modal.type === 'lock' ? 'lock' : 'deposit'} />
      <WithdrawModal isOpen={modal.type === 'withdraw'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <MintPCCModal isOpen={modal.type === 'mint'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <BurnPCCModal isOpen={modal.type === 'burn'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <BorrowModal isOpen={modal.type === 'borrow'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <RepayModal isOpen={modal.type === 'repay'} onClose={closeModal} loan={modal.data} onSuccess={handleSuccess} />
      <LendModal isOpen={modal.type === 'lend'} onClose={closeModal} loanRequest={modal.data} onSuccess={handleSuccess} />
      <UnlockModal isOpen={modal.type === 'unlock'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      {modal.type === 'export' && <ComplianceExportModal complianceSummary={complianceSummary} aggregateLock={aggregateLock} onClose={closeModal} />}
    </div>
  );
}
