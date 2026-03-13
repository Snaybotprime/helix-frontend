import { useState, useEffect, useRef, useCallback } from 'react';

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
 * MISSION CONTROL DASHBOARD
 * NASA ground station. Green phosphor on dark navy. Grid overlays.
 * Status lights. Share Tech Mono. Segmented telemetry displays.
 * Animated radar gauge for lock percentage.
 * ═══════════════════════════════════════════════════════════════
 */

// ── Palette ──
const GRN = '#00ff66';
const CYA = '#4488aa';
const AMB = '#ffaa00';
const RED = '#ff4444';
const PUR = '#aa66ff';
const DIM = '#223344';
const MUT = '#334455';
const FG = '#88aacc';
const BG = '#0a1018';
const BD = '#1a2838';
const DEEP = '#060d14';

const fmt = (n, d = 2) => {
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString(undefined, { maximumFractionDigits: d }) : '—';
};

// ── Primitives ──
const StatusDot = ({ status = 'nominal', size = 6 }) => {
  const c = status === 'nominal' ? GRN : status === 'warning' ? AMB : status === 'critical' ? RED : '#333';
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', background: c, flexShrink: 0,
      boxShadow: status !== 'inactive' ? `0 0 ${size}px ${c}50` : 'none',
    }} />
  );
};

const MPanel = ({ title, status = 'nominal', children }) => (
  <div style={{ background: BG, border: `1px solid ${BD}`, borderRadius: 4, position: 'relative', overflow: 'hidden' }}>
    {/* Grid overlay */}
    <div style={{ position: 'absolute', inset: 0, backgroundImage: `linear-gradient(${GRN}03 1px, transparent 1px), linear-gradient(90deg, ${GRN}03 1px, transparent 1px)`, backgroundSize: '20px 20px', pointerEvents: 'none' }} />
    {/* Header */}
    <div style={{ padding: '5px 10px', borderBottom: `1px solid ${BD}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(0,20,40,0.5)', position: 'relative', zIndex: 1 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <StatusDot status={status} />
        <span style={{ fontSize: 10, color: CYA, textTransform: 'uppercase', letterSpacing: '0.15em' }}>{title}</span>
      </div>
      <span style={{ fontSize: 8, color: DIM }}>{status.toUpperCase()}</span>
    </div>
    <div style={{ padding: '8px 10px', position: 'relative', zIndex: 1 }}>{children}</div>
  </div>
);

const Seg = ({ label, value, color = GRN, size = 'md' }) => {
  const fs = size === 'lg' ? 32 : size === 'md' ? 18 : 13;
  return (
    <div>
      {label && <div style={{ fontSize: 8, color: DIM, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: 2 }}>{label}</div>}
      <div style={{ fontSize: fs, color, textShadow: `0 0 8px ${color}30`, letterSpacing: 0.5 }}>{value}</div>
    </div>
  );
};

const MBtn = ({ label, color = GRN, onClick, disabled }) => (
  <button onClick={onClick} disabled={disabled} style={{
    flex: 1, padding: '5px 0', background: disabled ? 'transparent' : `${color}12`, border: `1px solid ${disabled ? BD : color + '30'}`,
    color: disabled ? DIM : color, fontSize: 9, cursor: disabled ? 'not-allowed' : 'pointer',
    fontFamily: 'inherit', letterSpacing: '0.1em', textTransform: 'uppercase', opacity: disabled ? 0.3 : 1,
  }}>{label}</button>
);

const MBar = ({ value, max = 100, color = GRN, h = 4 }) => (
  <div style={{ height: h, background: BD, border: `1px solid ${BD}`, overflow: 'hidden' }}>
    <div style={{ height: '100%', width: `${Math.min((value / max) * 100, 100)}%`, background: color, boxShadow: `0 0 6px ${color}30`, transition: 'width 0.5s' }} />
  </div>
);

const DataRow = ({ label, value, color = FG }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10 }}>
    <span style={{ color: MUT }}>{label}</span><span style={{ color }}>{value}</span>
  </div>
);

const Loading = () => <div style={{ color: DIM, fontSize: 10, padding: 4 }}>Scanning...</div>;
const Empty = ({ msg }) => <div style={{ color: MUT, fontSize: 10, padding: 4 }}>{msg}</div>;

// ── Radar Gauge ──
function RadarGauge({ lockPct }) {
  const canvasRef = useRef(null);
  const angleRef = useRef(0);
  const frameRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = 160, h = 160, cx = w / 2, cy = h / 2, r = 60;
    canvas.width = w; canvas.height = h;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      // Rings
      [0.33, 0.66, 1].forEach(s => {
        ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, Math.PI * 2);
        ctx.strokeStyle = `${GRN}12`; ctx.lineWidth = 0.5; ctx.stroke();
      });
      // Cross
      ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
      ctx.strokeStyle = `${GRN}08`; ctx.stroke();
      // Sweep
      const a = angleRef.current;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a - 0.5, a); ctx.closePath();
      ctx.fillStyle = `${GRN}0a`; ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.strokeStyle = `${GRN}40`; ctx.lineWidth = 1; ctx.stroke();
      // Lock dot
      const la = -Math.PI / 2 + (lockPct / 100) * Math.PI * 2;
      const dr = r * 0.6;
      ctx.beginPath(); ctx.arc(cx + Math.cos(la) * dr, cy + Math.sin(la) * dr, 4, 0, Math.PI * 2);
      ctx.fillStyle = GRN; ctx.shadowColor = GRN; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0;
      // Tier markers
      [35, 45, 55, 65, 70].forEach(t => {
        const ta = -Math.PI / 2 + (t / 100) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(cx + Math.cos(ta) * r, cy + Math.sin(ta) * r, 2, 0, Math.PI * 2);
        ctx.fillStyle = `${AMB}50`; ctx.fill();
      });
      angleRef.current += 0.015;
      frameRef.current = requestAnimationFrame(draw);
    };
    frameRef.current = requestAnimationFrame(draw);
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [lockPct]);

  return <canvas ref={canvasRef} style={{ display: 'block', margin: '0 auto' }} />;
}

// ══════════════════════════════════════════════════════════════
// PANELS
// ══════════════════════════════════════════════════════════════

function CompliancePanel({ onModal }) {
  const { complianceSummary: s, loading } = useComplianceData();
  if (loading) return <Loading />;
  if (!s) return <Empty msg="No compliance vault detected." />;
  const lockPct = (s.lockPercentage * 100).toFixed(1);
  const reqPct = (s.requiredPercentage * 100).toFixed(1);
  return (
    <>
      <RadarGauge lockPct={parseFloat(lockPct)} />
      <div style={{ textAlign: 'center', marginTop: 4 }}>
        <Seg value={`${lockPct}%`} label="Lock Percentage" size="md" />
      </div>
      <div style={{ textAlign: 'center', fontSize: 9, color: DIM, margin: '4px 0' }}>
        T{s.lockTier} THRESHOLD: {reqPct}% │ BUFFER: {(parseFloat(lockPct) - parseFloat(reqPct)).toFixed(1)}pp
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 8 }}>
        <Seg value={fmt(s.lockedCC)} label="Locked CC" size="sm" />
        <Seg value={fmt(s.unlockedCC ?? 0)} label="Available" size="sm" color={FG} />
        <Seg value={`${s.weightMultiplier.toFixed(1)}×`} label="Weight" size="sm" />
        <Seg value={fmt(s.pccMinted)} label="pCC Minted" size="sm" color={PUR} />
      </div>
      <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
        <MBtn label="Deposit + Lock" color={GRN} onClick={() => onModal('deposit')} />
        <MBtn label="Withdraw" color={FG} onClick={() => onModal('withdraw')} disabled={!s.unlockedCC || s.unlockedCC <= 0} />
      </div>
    </>
  );
}

function PortfolioPanel({ onModal }) {
  const { complianceSummary: cs, loading: cl } = useComplianceData();
  const { yieldSummary: ys, loading: yl } = useYieldData();
  const { pccSummary } = usePCCData();
  if (cl || yl) return <Loading />;
  if (!cs && (!ys || ys.vaults.length === 0)) return <Empty msg="No positions." />;
  const canMint = cs && (cs.lockTier ?? 0) > 0 && (pccSummary?.eligibleToMint ?? 0) > 0;
  return (
    <>
      {cs && (
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}><StatusDot /><span style={{ color: CYA }}>CC Lock — T{cs.lockTier}</span></div>
          <span style={{ color: GRN }}>{fmt(cs.lockedCC)} CC</span>
        </div>
      )}
      {cs && (
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}><StatusDot status={cs.pccMinted > 0 ? 'nominal' : 'inactive'} /><span style={{ color: CYA }}>pCC Minted</span></div>
          <span style={{ color: PUR }}>{fmt(cs.pccMinted)}</span>
        </div>
      )}
      {ys && ys.vaults.map(v => (
        <div key={v.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}><StatusDot /><span style={{ color: CYA }}>{v.asset || 'Yield'}</span></div>
          <span style={{ color: AMB }}>{fmt(v.depositedAmount, 4)}</span>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
        {cs && <MBtn label="Lock" color={GRN} onClick={() => onModal('lock')} />}
        <MBtn label="Mint pCC" color={PUR} onClick={() => onModal('mint')} disabled={!canMint} />
      </div>
    </>
  );
}

function PCCPanel({ onModal }) {
  const { pccSummary: s, loading } = usePCCData();
  const { complianceSummary: cs } = useComplianceData();
  if (loading) return <Loading />;
  if (!s || (s.totalMinted === 0 && s.eligibleToMint === 0)) return <Empty msg="No pCC tokens." />;
  return (
    <>
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <Seg value={fmt(s.totalMinted)} label="Total pCC" color={PUR} size="lg" />
      </div>
      {s.totalMinted > 0 && (
        <div style={{ height: 10, background: DEEP, display: 'flex', overflow: 'hidden', border: `1px solid ${BD}`, marginBottom: 8 }}>
          <div style={{ width: `${(s.totalPledged / s.totalMinted) * 100}%`, background: `${PUR}40`, borderRight: `1px solid ${PUR}` }} />
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, marginBottom: 6 }}>
        <span style={{ color: PUR }}>PLEDGED: {fmt(s.totalPledged)} ({s.totalMinted > 0 ? ((s.totalPledged / s.totalMinted) * 100).toFixed(0) : 0}%)</span>
        <span style={{ color: CYA }}>FREE: {fmt(s.totalFree)}</span>
      </div>
      {s.tokens.length > 0 && (
        <div style={{ borderTop: `1px solid ${BD}`, paddingTop: 4, marginTop: 2 }}>
          {s.tokens.map(t => (
            <div key={t.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 0', fontSize: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <StatusDot status={t.pledged ? 'warning' : 'nominal'} size={4} />
                <span style={{ color: DIM }}>{t.tokenId?.slice(0, 12) || '—'}</span>
              </div>
              <span style={{ color: PUR }}>{fmt(t.amount)}</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
        <MBtn label="Borrow" color={CYA} onClick={() => onModal('borrow')} disabled={!cs || s.totalFree <= 0} />
        <MBtn label="Redeem" color={PUR} onClick={() => onModal('burn')} disabled={s.totalMinted <= 0} />
      </div>
    </>
  );
}

function LoanPanel({ onModal }) {
  const { borrowedLoans, lentLoans, totalBorrowed, totalLent, totalInterestAccrued, loading, error } = useLoanData();
  if (loading) return <Loading />;
  if (error) return <Empty msg={error} />;
  if (borrowedLoans.length === 0 && lentLoans.length === 0) return <Empty msg="No active orbits." />;
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
        <Seg value={fmt(totalBorrowed)} label="Borrowed" size="sm" color={RED} />
        <Seg value={fmt(totalLent)} label="Lent" size="sm" />
        <Seg value={fmt(totalInterestAccrued)} label="Interest" size="sm" color={AMB} />
      </div>
      {borrowedLoans.length > 0 && (
        <>
          <div style={{ fontSize: 8, color: DIM, letterSpacing: '0.15em', marginTop: 6, marginBottom: 3 }}>BORROWED ORBITS</div>
          {borrowedLoans.map(l => (
            <div key={l.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10, gap: 4 }}>
              <span style={{ color: FG }}>{fmt(l.loanAmount)}</span>
              <span style={{ color: GRN }}>{l.interestRateBps}bp</span>
              <span style={{ color: DIM }}>{l.loanStatus}</span>
              {!l.isClosed && <MBtn label="Repay" color={AMB} onClick={() => onModal('repay', l)} />}
            </div>
          ))}
        </>
      )}
      {lentLoans.length > 0 && (
        <>
          <div style={{ fontSize: 8, color: DIM, letterSpacing: '0.15em', marginTop: 6, marginBottom: 3 }}>LENT ORBITS</div>
          {lentLoans.map(l => (
            <div key={l.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10 }}>
              <span style={{ color: GRN }}>{fmt(l.loanAmount)}</span>
              <span style={{ color: GRN }}>{l.interestRateBps}bp</span>
              <span style={{ color: DIM }}>{l.loanStatus}</span>
            </div>
          ))}
        </>
      )}
    </>
  );
}

function MarketPanel({ onModal }) {
  const { myRequests, fillableRequests, marketStats, loading, error } = useLoanMarketData();
  if (loading) return <Loading />;
  if (error) return <Empty msg={error} />;
  if (myRequests.length === 0 && fillableRequests.length === 0) return <Empty msg="No signals." />;
  const stats = marketStats || {};
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4, marginBottom: 6 }}>
        <Seg value={String(stats.totalOpenRequests ?? 0)} label="Open" size="sm" />
        <Seg value={String(stats.totalActiveLoans ?? 0)} label="Active" size="sm" />
        <Seg value={Number.isFinite(stats.avgInterestRate) ? `${Math.round(stats.avgInterestRate)}` : '—'} label="Avg bps" size="sm" />
      </div>
      {fillableRequests.length > 0 && (
        <>
          <div style={{ fontSize: 8, color: DIM, letterSpacing: '0.15em', marginBottom: 3 }}>INCOMING SIGNALS</div>
          {fillableRequests.map(r => (
            <div key={r.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10 }}>
              <span style={{ color: CYA }}>{r.borrower?.slice(0, 12) || '—'}</span>
              <span style={{ color: FG }}>{fmt(r.requestedAmount)}</span>
              <span style={{ color: GRN }}>{r.maxInterestRateBps}bp</span>
              <MBtn label="Fill" color={GRN} onClick={() => onModal('lend', r)} />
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
  if (vestingEntries.length === 0) return <Empty msg="No active streams." />;
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 6 }}>
        <Seg value={fmt(totalVesting)} label="Total Vesting" size="sm" />
        <Seg value={fmt(totalUnlocked)} label="Unlocked" size="sm" color={GRN} />
      </div>
      {vestingEntries.map(v => {
        const pct = v.totalAmount > 0 ? (v.cumulativeUnlocked / v.totalAmount) * 100 : 0;
        return (
          <div key={v.contractId} style={{ marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 2 }}>
              <span style={{ color: DIM }}>{v.vaultId?.slice(0, 8) || 'V'}</span>
              <span style={{ color: FG }}>{fmt(v.totalAmount)} CC</span>
              <span style={{ color: v.isComplete ? GRN : AMB }}>{v.isComplete ? 'DONE' : `${v.daysRemaining}d`}</span>
            </div>
            <MBar value={pct} color={v.isComplete ? GRN : AMB} />
            <div style={{ fontSize: 9, color: DIM, marginTop: 1 }}>{fmt(v.dailyUnlockAmount)} CC/day</div>
          </div>
        );
      })}
      <MBtn label="Initiate Unlock" color={RED} onClick={() => onModal('unlock')} disabled={!cs?.lockedCC || cs.lockedCC <= 0} />
    </>
  );
}

function AggregatePanel() {
  const { aggregateLock: a, loading } = useAggregateLockData();
  const { complianceSummary: cs } = useComplianceData();
  if (loading) return <Loading />;
  if (!a || a.vaultCount === 0) return <Empty msg="No lock telemetry." />;
  const pct = (a.aggregatePercentage * 100).toFixed(1);
  return (
    <>
      <div style={{ textAlign: 'center', margin: '4px 0' }}>
        <Seg value={`${pct}%`} label="Aggregate Lock" size="md" />
      </div>
      <MBar value={parseFloat(pct)} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 6 }}>
        <Seg value={fmt(a.totalLocked)} label="Locked" size="sm" />
        <Seg value={fmt(a.totalEarnings)} label="Earnings" size="sm" color={FG} />
        <Seg value={`T${cs?.lockTier ?? a.effectiveTier}`} label="Eff. Tier" size="sm" />
        <Seg value={String(a.vaultCount)} label="Vaults" size="sm" color={FG} />
      </div>
      {a.sources?.length > 0 && (
        <div style={{ borderTop: `1px solid ${BD}`, paddingTop: 4, marginTop: 6 }}>
          {a.sources.map((s, i) => (
            <div key={s.vaultId || i} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: 10 }}>
              <span style={{ color: DIM }}>{s.vaultId?.slice(0, 8) || `Src ${i + 1}`}</span>
              <span style={{ color: GRN }}>{fmt(s.lockedCC)} CC</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function RiskPanel() {
  const { insuranceFund, loansAtRisk, totalPccAtRisk, activeRedirections, insuranceFundHealthy, hasActiveRedirections, isLoading, error } = useRiskData();
  if (isLoading) return <Loading />;
  if (error) return <Empty msg={error} />;
  const fund = insuranceFund || {};
  return (
    <>
      <div style={{ textAlign: 'center', marginBottom: 6 }}>
        <Seg value={insuranceFundHealthy ? 'NOMINAL' : 'ALERT'} label="System Status" size="md" color={insuranceFundHealthy ? GRN : RED} />
      </div>
      <DataRow label="Insurance Fund" value={`${fmt(fund.fundBalance ?? 0)} CC`} color={GRN} />
      <DataRow label="Coverage Ratio" value={fund.coverageRatio != null ? `${(fund.coverageRatio * 100).toFixed(1)}%` : '—'} color={insuranceFundHealthy ? GRN : AMB} />
      <DataRow label="Loans at Risk" value={String(loansAtRisk?.length ?? 0)} color={loansAtRisk?.length ? AMB : GRN} />
      <DataRow label="pCC at Risk" value={fmt(totalPccAtRisk)} color={totalPccAtRisk > 0 ? AMB : GRN} />
      <DataRow label="Redirections" value={String(activeRedirections?.length ?? 0)} color={hasActiveRedirections ? AMB : GRN} />
    </>
  );
}

function YieldPanel() {
  const { yieldSummary: y, loading } = useYieldData();
  if (loading) return <Loading />;
  if (!y || y.vaults.length === 0) return <Empty msg="No yield telemetry." />;
  return (
    <>
      <Seg value={fmt(y.totalDeposited, 4)} label="Total Deposited" size="sm" />
      <div style={{ marginTop: 6 }}>
        {y.vaults.map(v => (
          <div key={v.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}><StatusDot size={4} /><span style={{ color: CYA }}>{v.asset || '—'}</span></div>
            <span style={{ color: GRN }}>{fmt(v.depositedAmount, 4)}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function AdapterPanel() {
  const { adapterSummary: a, loading } = useAdapterData();
  if (loading) return <Loading />;
  if (!a || a.adapters.length === 0) return <Empty msg="No adapters online." />;
  return (
    <>
      {a.adapters.map(ad => {
        const healthy = !ad.absoluteCap || (ad.currentAllocation / ad.absoluteCap) < 0.9;
        return (
          <div key={ad.contractId} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', borderBottom: `1px solid ${DEEP}`, fontSize: 10 }}>
            <StatusDot status={healthy ? 'nominal' : 'warning'} size={5} />
            <span style={{ flex: 1, color: CYA }}>{ad.yieldSource || '—'}</span>
            <span style={{ color: FG }}>{fmt(ad.currentAllocation, 4)}</span>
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
  if (!s) return <Empty msg="No compliance telemetry." />;
  const rows = [
    { k: 'LOCKED', v: `${fmt(s.lockedCC)} CC` }, { k: 'LOCK %', v: `${(s.lockPercentage * 100).toFixed(1)}%` },
    { k: 'TIER', v: `T${s.lockTier}` }, { k: 'WEIGHT', v: `${s.weightMultiplier.toFixed(1)}×` },
    { k: 'pCC OUT', v: fmt(s.pccMinted) }, { k: 'VESTINGS', v: String(s.vestingCount) },
    ...(a ? [{ k: 'AGG LOCK', v: `${(a.aggregatePercentage * 100).toFixed(1)}%` }] : []),
    { k: 'STATE', v: s.complianceState || '—' },
  ];
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
        {rows.map(r => (
          <div key={r.k}>
            <div style={{ fontSize: 7, color: DIM, letterSpacing: '0.15em' }}>{r.k}</div>
            <div style={{ fontSize: 12, color: GRN, marginTop: 1 }}>{r.v}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
        <MBtn label="Export Snapshot" color={GRN} onClick={() => onModal('export')} />
      </div>
    </>
  );
}


// ══════════════════════════════════════════════════════════════
// MAIN EXPORT
// ══════════════════════════════════════════════════════════════
export default function MissionControlDashboard() {
  const { refreshData } = useHelixData();
  const { complianceSummary } = useComplianceData();
  const { aggregateLock } = useAggregateLockData();
  const [modal, setModal] = useState({ type: null, data: null });

  const openModal = useCallback((type, data = null) => setModal({ type, data }), []);
  const closeModal = () => setModal({ type: null, data: null });
  const handleSuccess = async () => { closeModal(); await refreshData?.(); };

  return (
    <div style={{ fontFamily: "'Share Tech Mono', 'Courier New', monospace", fontSize: 11 }}>
      <link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" />

      {/* 4-column mission grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, background: BD }}>
        <MPanel title="Lock Tracking" status="nominal">
          <CompliancePanel onModal={openModal} />
        </MPanel>
        <MPanel title="CIP-0105 Portfolio">
          <PortfolioPanel onModal={openModal} />
        </MPanel>
        <MPanel title="pCC Telemetry" status="nominal">
          <PCCPanel onModal={openModal} />
        </MPanel>
        <MPanel title="Loan Orbits">
          <LoanPanel onModal={openModal} />
        </MPanel>
        <MPanel title="Market Signals">
          <MarketPanel onModal={openModal} />
        </MPanel>
        <MPanel title="Vesting Streams">
          <VestingPanel onModal={openModal} />
        </MPanel>
        <MPanel title="Aggregate Lock">
          <AggregatePanel />
        </MPanel>
        <MPanel title="Risk Telemetry" status={modal.type ? 'warning' : 'nominal'}>
          <RiskPanel />
        </MPanel>
        <MPanel title="Yield Vaults">
          <YieldPanel />
        </MPanel>
        <MPanel title="Adapter Status">
          <AdapterPanel />
        </MPanel>
        <div style={{ gridColumn: 'span 2' }}>
          <MPanel title="Foundation Sync — CIP-0105" status="nominal">
            <FoundationPanel onModal={openModal} />
          </MPanel>
        </div>
      </div>

      {/* Modals */}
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
