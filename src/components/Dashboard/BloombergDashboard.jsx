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

// ── Real Modals (unchanged) ──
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
 * BLOOMBERG TERMINAL DASHBOARD
 * Replaces ModularDashboard when theme === 'bloomberg'
 *
 * Design: orange-on-black, monospaced, zero radius, dense 3-col
 * grid, command palette (⌘K), all 11 SV panels re-rendered
 * with Bloomberg-specific interiors.
 *
 * Data: 100% real — all hooks identical to original panels.
 * Modals: unchanged — same ComplianceDepositModal, BorrowModal, etc.
 * ═══════════════════════════════════════════════════════════════
 */

// ── Palette ──
const O = '#ff9500'; // accent orange
const G = '#00ff88'; // success green
const R = '#ff4444'; // danger red
const W = '#ffaa00'; // warning amber
const P = '#c24af9'; // purple (pCC)
const B = '#4488ff'; // blue (lending)
const M = '#555555'; // muted
const D = '#333333'; // dim
const BG = '#0a0a0a';
const BD = '#1e1e1e';

// ── Primitives ──
const fmt = (n, d = 2) => {
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString(undefined, { maximumFractionDigits: d }) : '—';
};

const Panel = ({ title, tag, tagColor, children }) => (
  <div style={{ background: BG, border: `1px solid ${BD}`, borderBottom: `2px solid ${O}`, overflow: 'hidden' }}>
    <div style={{ padding: '5px 10px', borderBottom: `1px solid ${BD}`, background: '#060606', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ color: O, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.12em' }}>{title}</span>
      {tag && <span style={{ fontSize: 9, padding: '1px 6px', background: `${tagColor || O}18`, color: tagColor || O, fontWeight: 700 }}>{tag}</span>}
    </div>
    <div style={{ padding: '8px 10px' }}>{children}</div>
  </div>
);

const Stat = ({ label, value, color = O, unit }) => (
  <div style={{ padding: '2px 0' }}>
    <div style={{ color: M, fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</div>
    <div style={{ color, fontSize: 14, fontWeight: 700 }}>{value}{unit && <span style={{ fontSize: 9, color: D, marginLeft: 3 }}>{unit}</span>}</div>
  </div>
);

const Btn = ({ label, color = O, onClick, disabled }) => (
  <button onClick={onClick} disabled={disabled} style={{
    flex: 1, padding: '5px 0', background: disabled ? '#0a0a0a' : `${color}12`, border: `1px solid ${disabled ? '#1a1a1a' : color + '30'}`,
    color: disabled ? '#333' : color, fontSize: 9, fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer',
    fontFamily: 'inherit', letterSpacing: '0.08em', textTransform: 'uppercase', opacity: disabled ? 0.4 : 1,
  }}>{label}</button>
);

const Bar = ({ value, max = 100, color = O, h = 3 }) => (
  <div style={{ height: h, background: '#1a1a1a', overflow: 'hidden' }}>
    <div style={{ height: '100%', width: `${Math.min((value / max) * 100, 100)}%`, background: color, transition: 'width 0.5s' }} />
  </div>
);

const Loading = () => <div style={{ color: M, fontSize: 11, padding: 8 }}>Loading...</div>;
const Empty = ({ msg }) => <div style={{ color: M, fontSize: 11, padding: 8 }}>{msg}</div>;


// ══════════════════════════════════════════════════════════════
// PANELS — each wired to real hooks
// ══════════════════════════════════════════════════════════════

function CompliancePanel({ onModal }) {
  const { complianceSummary: s, loading } = useComplianceData();
  if (loading) return <Loading />;
  if (!s) return <Empty msg="No compliance vault found." />;
  const lockPct = (s.lockPercentage * 100).toFixed(1);
  const reqPct = (s.requiredPercentage * 100).toFixed(1);
  return (
    <>
      <div style={{ textAlign: 'center', margin: '4px 0' }}>
        <div style={{ fontSize: 36, fontWeight: 700, color: G }}>{lockPct}%</div>
        <div style={{ fontSize: 9, color: D, letterSpacing: '0.08em' }}>LOCKED PERCENTAGE</div>
      </div>
      <Bar value={parseFloat(lockPct)} />
      <div style={{ fontSize: 9, color: D, textAlign: 'center', margin: '4px 0' }}>REQ: {reqPct}% | BUFFER: {(parseFloat(lockPct) - parseFloat(reqPct)).toFixed(1)}pp</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
        <Stat label="Locked CC" value={fmt(s.lockedCC)} />
        <Stat label="Available" value={fmt(s.unlockedCC ?? 0)} />
        <Stat label="Earnings" value={fmt(s.lifetimeEarnings)} />
        <Stat label="pCC Minted" value={fmt(s.pccMinted)} color={P} />
        <Stat label="Weight" value={`${s.weightMultiplier.toFixed(1)}×`} color={G} />
        <Stat label="Vestings" value={String(s.vestingCount)} />
      </div>
      <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
        <Btn label="Deposit" color={G} onClick={() => onModal('deposit')} />
        <Btn label="Withdraw" color={M} onClick={() => onModal('withdraw')} disabled={!s.unlockedCC || s.unlockedCC <= 0} />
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
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: `1px solid ${BD}`, fontSize: 10 }}>
          <span style={{ color: M }}>CC Locked — T{cs.lockTier}</span>
          <span style={{ color: O }}>{fmt(cs.lockedCC)} CC</span>
          <span style={{ color: G, fontSize: 9 }}>Active</span>
        </div>
      )}
      {cs && (
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: `1px solid ${BD}`, fontSize: 10 }}>
          <span style={{ color: M }}>pCC Minted</span>
          <span style={{ color: P }}>{fmt(cs.pccMinted)}</span>
          <span style={{ color: P, fontSize: 9 }}>MINT</span>
        </div>
      )}
      {ys && ys.vaults.map(v => (
        <div key={v.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: `1px solid ${BD}`, fontSize: 10 }}>
          <span style={{ color: M }}>{v.asset || 'Yield'}</span>
          <span style={{ color: O }}>{fmt(v.depositedAmount, 4)}</span>
          <span style={{ color: W, fontSize: 9 }}>YIELD</span>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
        {cs && <Btn label="Lock" color={G} onClick={() => onModal('lock')} />}
        <Btn label="Mint pCC" color={P} onClick={() => onModal('mint')} disabled={!canMint} />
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
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 28, fontWeight: 700, color: P }}>{fmt(s.totalMinted)}</div>
        <div style={{ fontSize: 9, color: D }}>TOTAL pCC</div>
      </div>
      {s.totalMinted > 0 && (
        <div style={{ margin: '6px 0', height: 14, background: '#111', display: 'flex', overflow: 'hidden' }}>
          <div style={{ width: `${(s.totalPledged / s.totalMinted) * 100}%`, background: `${O}60`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, color: '#fff', fontWeight: 700 }}>
            {((s.totalPledged / s.totalMinted) * 100).toFixed(0)}%
          </div>
          <div style={{ flex: 1, background: `${G}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, color: G, fontWeight: 700 }}>
            {((s.totalFree / s.totalMinted) * 100).toFixed(0)}%
          </div>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        <Stat label="Pledged" value={fmt(s.totalPledged)} color={O} />
        <Stat label="Free" value={fmt(s.totalFree)} color={G} />
        <Stat label="Eligible" value={fmt(s.eligibleToMint)} />
        <Stat label="Tokens" value={String(s.tokens.length)} />
      </div>
      {s.tokens.length > 0 && (
        <div style={{ borderTop: `1px solid ${BD}`, paddingTop: 4, marginTop: 4 }}>
          {s.tokens.map(t => (
            <div key={t.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: 10 }}>
              <span style={{ color: D }}>{t.tokenId ? t.tokenId.slice(0, 12) : '—'}</span>
              {t.pledged && <span style={{ color: W, fontSize: 9 }}>pledged</span>}
              <span style={{ color: O }}>{fmt(t.amount)} pCC</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
        <Btn label="Borrow" color={B} onClick={() => onModal('borrow')} disabled={!cs || s.totalFree <= 0} />
        <Btn label="Redeem" color={P} onClick={() => onModal('burn')} disabled={s.totalMinted <= 0} />
      </div>
    </>
  );
}

function LoanPositionPanel_BB({ onModal }) {
  const { borrowedLoans, lentLoans, totalBorrowed, totalLent, totalInterestAccrued, loading, error } = useLoanData();
  if (loading) return <Loading />;
  if (error) return <Empty msg={error} />;
  if (borrowedLoans.length === 0 && lentLoans.length === 0) return <Empty msg="No active loans." />;
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
        <Stat label="Borrowed" value={fmt(totalBorrowed)} color={R} />
        <Stat label="Lent" value={fmt(totalLent)} color={G} />
        <Stat label="Interest" value={fmt(totalInterestAccrued)} color={W} />
      </div>
      {borrowedLoans.length > 0 && (
        <>
          <div style={{ fontSize: 9, color: D, letterSpacing: '0.08em', marginTop: 6, marginBottom: 3, borderBottom: `1px solid ${BD}`, paddingBottom: 2 }}>BORROWED</div>
          {borrowedLoans.map(l => (
            <div key={l.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0', borderBottom: '1px solid #0a0a0a', fontSize: 10, flexWrap: 'wrap', gap: 4 }}>
              <span style={{ color: O }}>{fmt(l.loanAmount)}</span>
              <span style={{ color: G }}>{l.interestRateBps}bp</span>
              <span style={{ color: D }}>acc:{fmt(l.interestAccrued)}</span>
              <span style={{ color: D }}>{l.loanStatus}</span>
              {!l.isClosed && <Btn label="Repay" color={O} onClick={() => onModal('repay', l)} />}
            </div>
          ))}
        </>
      )}
      {lentLoans.length > 0 && (
        <>
          <div style={{ fontSize: 9, color: D, letterSpacing: '0.08em', marginTop: 6, marginBottom: 3, borderBottom: `1px solid ${BD}`, paddingBottom: 2 }}>LENT</div>
          {lentLoans.map(l => (
            <div key={l.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 10 }}>
              <span style={{ color: G }}>{fmt(l.loanAmount)}</span>
              <span style={{ color: G }}>{l.interestRateBps}bp</span>
              <span style={{ color: D }}>{l.loanStatus}</span>
            </div>
          ))}
        </>
      )}
    </>
  );
}

function LoanMarketPanel_BB({ onModal }) {
  const { myRequests, fillableRequests, marketStats, loading, error } = useLoanMarketData();
  if (loading) return <Loading />;
  if (error) return <Empty msg={error} />;
  if (myRequests.length === 0 && fillableRequests.length === 0) return <Empty msg="No open requests." />;
  const stats = marketStats || {};
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
        <Stat label="Open" value={String(stats.totalOpenRequests ?? 0)} />
        <Stat label="Active" value={String(stats.totalActiveLoans ?? 0)} />
        <Stat label="Avg Rate" value={Number.isFinite(stats.avgInterestRate) ? `${Math.round(stats.avgInterestRate)} bps` : '—'} />
      </div>
      {fillableRequests.length > 0 && (
        <>
          <div style={{ fontSize: 9, color: D, letterSpacing: '0.08em', marginTop: 6, marginBottom: 3 }}>FILLABLE</div>
          {fillableRequests.map(r => (
            <div key={r.contractId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '3px 0', borderBottom: '1px solid #0a0a0a', fontSize: 10 }}>
              <span style={{ color: '#4488aa' }}>{r.borrower?.slice(0, 12) || '—'}</span>
              <span style={{ color: O }}>{fmt(r.requestedAmount)}</span>
              <span style={{ color: G }}>{r.maxInterestRateBps}bp</span>
              <span style={{ color: D }}>{r.requestedDurationDays}d</span>
              <Btn label="Lend" color={G} onClick={() => onModal('lend', r)} />
            </div>
          ))}
        </>
      )}
      {myRequests.length > 0 && (
        <>
          <div style={{ fontSize: 9, color: D, letterSpacing: '0.08em', marginTop: 6, marginBottom: 3 }}>MY REQUESTS</div>
          {myRequests.map(r => (
            <div key={r.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 10 }}>
              <span style={{ color: O }}>{fmt(r.pccAmount)} pCC</span>
              <span style={{ color: M }}>{fmt(r.requestedAmount)} req</span>
              <span style={{ color: D }}>{r.maxInterestRateBps}bp</span>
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
  if (vestingEntries.length === 0) return <Empty msg="No active vestings." />;
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4, marginBottom: 6 }}>
        <Stat label="Vesting" value={fmt(totalVesting)} unit="CC" />
        <Stat label="Unlocked" value={fmt(totalUnlocked)} unit="CC" color={G} />
        <Stat label="Remaining" value={fmt(totalVesting - totalUnlocked)} unit="CC" />
      </div>
      {vestingEntries.map(v => {
        const pct = v.totalAmount > 0 ? (v.cumulativeUnlocked / v.totalAmount) * 100 : 0;
        return (
          <div key={v.contractId} style={{ marginBottom: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 2 }}>
              <span style={{ color: D }}>{v.vaultId?.slice(0, 8) || 'V'}</span>
              <span style={{ color: O }}>{fmt(v.totalAmount)} CC</span>
              <span style={{ color: v.isComplete ? G : W }}>{v.isComplete ? 'Done' : `${v.daysRemaining}d`}</span>
            </div>
            <Bar value={pct} color={v.isComplete ? G : O} />
            <div style={{ fontSize: 9, color: D, marginTop: 1 }}>{fmt(v.dailyUnlockAmount)} CC/day · {fmt(v.cumulativeUnlocked)} unlocked</div>
          </div>
        );
      })}
      <Btn label="Initiate Unlock" color={R} onClick={() => onModal('unlock')} disabled={!cs?.lockedCC || cs.lockedCC <= 0} />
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
      <div style={{ textAlign: 'center', margin: '4px 0' }}>
        <div style={{ fontSize: 28, fontWeight: 700, color: G }}>{pct}%</div>
        <div style={{ fontSize: 9, color: D }}>AGGREGATE LOCK</div>
      </div>
      <Bar value={parseFloat(pct)} color={G} h={4} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginTop: 6 }}>
        <Stat label="Locked" value={`${fmt(a.totalLocked)} CC`} />
        <Stat label="Earnings" value={`${fmt(a.totalEarnings)} CC`} />
        <Stat label="Eff. Tier" value={`T${cs?.lockTier ?? a.effectiveTier}`} color={G} />
        <Stat label="Vaults" value={String(a.vaultCount)} />
      </div>
      {a.sources?.length > 0 && (
        <div style={{ borderTop: `1px solid ${BD}`, paddingTop: 4, marginTop: 6 }}>
          {a.sources.map((s, i) => (
            <div key={s.vaultId || i} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', fontSize: 10 }}>
              <span style={{ color: D }}>{s.vaultId?.slice(0, 8) || `Src ${i + 1}`}</span>
              <span style={{ color: O }}>{fmt(s.lockedCC)} CC</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function RiskPanel() {
  const { insuranceFund, loansAtRisk, totalPccAtRisk, activeRedirections, totalRedirectedAmount, insuranceFundHealthy, hasActiveRedirections, isLoading, error } = useRiskData();
  if (isLoading) return <Loading />;
  if (error) return <Empty msg={error} />;
  const fund = insuranceFund || {};
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        <Stat label="Insurance" value={fmt(fund.fundBalance ?? 0)} unit="CC" color={G} />
        <Stat label="Coverage" value={fund.coverageRatio != null ? `${(fund.coverageRatio * 100).toFixed(1)}%` : '—'} color={insuranceFundHealthy ? G : W} />
      </div>
      <div style={{ marginTop: 6, padding: 4, background: '#060606', border: `1px solid ${BD}`, fontSize: 10 }}>
        <div style={{ color: D, fontSize: 9, letterSpacing: '0.08em', marginBottom: 3 }}>STATUS</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}>
          <span style={{ color: M }}>Fund health</span><span style={{ color: insuranceFundHealthy ? G : R }}>{insuranceFundHealthy ? 'OK' : 'CHECK'}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}>
          <span style={{ color: M }}>Loans at risk</span><span style={{ color: loansAtRisk?.length ? W : G }}>{loansAtRisk?.length ?? 0}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}>
          <span style={{ color: M }}>pCC at risk</span><span style={{ color: totalPccAtRisk > 0 ? W : G }}>{fmt(totalPccAtRisk)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '1px 0' }}>
          <span style={{ color: M }}>Redirections</span><span style={{ color: hasActiveRedirections ? W : G }}>{activeRedirections?.length ?? 0}</span>
        </div>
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
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 4 }}>
        <Stat label="Deposited" value={fmt(y.totalDeposited, 4)} />
        <Stat label="Vaults" value={String(y.vaults.length)} />
      </div>
      {y.vaults.map(v => (
        <div key={v.contractId} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: '1px solid #0a0a0a', fontSize: 10 }}>
          <span style={{ color: '#888' }}>{v.asset || '—'}</span>
          <span style={{ color: O }}>{fmt(v.depositedAmount, 4)}</span>
          <span style={{ color: D }}>{fmt(v.vaultShares, 2)} sh</span>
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
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, marginBottom: 4 }}>
        <Stat label="Total Alloc" value={fmt(a.totalAllocation, 4)} />
        <Stat label="Real Assets" value={fmt(a.totalRealAssets, 4)} />
      </div>
      {a.adapters.map(ad => {
        const usage = ad.absoluteCap ? (ad.currentAllocation / ad.absoluteCap) * 100 : 0;
        return (
          <div key={ad.contractId} style={{ marginBottom: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, marginBottom: 1 }}>
              <span style={{ color: '#666' }}>{ad.yieldSource || '—'}</span>
              <span style={{ color: O }}>{fmt(ad.currentAllocation, 4)}</span>
            </div>
            {ad.absoluteCap && <Bar value={usage} color={usage > 80 ? R : P} />}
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
  if (!s) return <Empty msg="No compliance data." />;
  const rows = [
    { k: 'SV PartyId', v: s.svPartyId || '—' },
    { k: 'Lock Tier', v: `Tier ${s.lockTier}` },
    { k: 'Lock %', v: `${(s.lockPercentage * 100).toFixed(1)}%` },
    { k: 'Locked CC', v: fmt(s.lockedCC) },
    { k: 'Lifetime Earnings', v: fmt(s.lifetimeEarnings) },
    { k: 'pCC Outstanding', v: fmt(s.pccMinted) },
    { k: 'Weight', v: `${s.weightMultiplier.toFixed(1)}×` },
    ...(a ? [{ k: 'Aggregate Lock', v: `${(a.aggregatePercentage * 100).toFixed(1)}%` }] : []),
    { k: 'Compliance', v: s.complianceState || '—' },
  ];
  return (
    <>
      {rows.map(r => (
        <div key={r.k} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0', borderBottom: '1px solid #0a0a0a', fontSize: 10 }}>
          <span style={{ color: M }}>{r.k}</span><span style={{ color: O }}>{r.v}</span>
        </div>
      ))}
      <div style={{ marginTop: 8 }}><Btn label="Export Snapshot" color={G} onClick={() => onModal('export')} /></div>
    </>
  );
}


// ══════════════════════════════════════════════════════════════
// COMMAND PALETTE
// ══════════════════════════════════════════════════════════════
function CmdPalette({ open, onClose, onCmd }) {
  const [input, setInput] = useState('');
  const ref = useRef(null);
  useEffect(() => { if (open) { setInput(''); ref.current?.focus(); } }, [open]);
  if (!open) return null;
  const cmds = [
    { key: 'DEPOSIT', desc: 'Deposit & Lock CC' }, { key: 'WITHDRAW', desc: 'Withdraw unlocked CC' },
    { key: 'MINT', desc: 'Mint pCC from locked CC' }, { key: 'BURN', desc: 'Burn pCC → redeem CC' },
    { key: 'BORROW', desc: 'Request loan against pCC' }, { key: 'REPAY', desc: 'Repay outstanding loan' },
    { key: 'LEND', desc: 'Fill loan request' }, { key: 'UNLOCK', desc: 'Initiate unlock → vesting' },
    { key: 'EXPORT', desc: 'Export Foundation report' },
  ];
  const filtered = cmds.filter(c => c.key.includes(input.toUpperCase()) || c.desc.toLowerCase().includes(input.toLowerCase()));
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 99999, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 100 }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: BG, border: `1px solid ${O}`, width: 520 }}>
        <div style={{ padding: '8px 12px', borderBottom: `1px solid ${BD}`, display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: O, fontSize: 11 }}>CMD&gt;</span>
          <input ref={ref} value={input} onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape') onClose(); if (e.key === 'Enter' && filtered.length) { onCmd(filtered[0].key); onClose(); } }}
            style={{ flex: 1, background: 'transparent', border: 'none', color: O, fontSize: 13, outline: 'none', fontFamily: 'inherit' }} placeholder="Type command..." />
        </div>
        {filtered.map(c => (
          <div key={c.key} onClick={() => { onCmd(c.key); onClose(); }}
            style={{ padding: '6px 12px', display: 'flex', justifyContent: 'space-between', cursor: 'pointer', fontSize: 12, borderBottom: '1px solid #111' }}
            onMouseEnter={e => e.currentTarget.style.background = '#1a1a1a'} onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
            <span style={{ color: G, fontWeight: 700 }}>{c.key}</span>
            <span style={{ color: M }}>{c.desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
}


// ══════════════════════════════════════════════════════════════
// MAIN EXPORT
// ══════════════════════════════════════════════════════════════
export default function BloombergDashboard() {
  const { refreshData } = useHelixData();
  const { complianceSummary } = useComplianceData();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [modal, setModal] = useState({ type: null, data: null });

  useEffect(() => {
    const h = (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setCmdOpen(true); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const openModal = useCallback((type, data = null) => setModal({ type, data }), []);
  const closeModal = () => setModal({ type: null, data: null });
  const handleSuccess = async () => { closeModal(); await refreshData?.(); };

  const handleCmd = useCallback((cmd) => {
    const map = { DEPOSIT: 'deposit', WITHDRAW: 'withdraw', MINT: 'mint', BURN: 'burn', BORROW: 'borrow', REPAY: 'repay', LEND: 'lend', UNLOCK: 'unlock', EXPORT: 'export' };
    openModal(map[cmd] || null);
  }, [openModal]);

  return (
    <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>
      <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;700&display=swap" rel="stylesheet" />

      <CmdPalette open={cmdOpen} onClose={() => setCmdOpen(false)} onCmd={handleCmd} />

      {/* 3-column grid of all 11 panels */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, background: BD }}>
        <Panel title="Compliance Overview" tag={`T${complianceSummary?.lockTier ?? '—'}`} tagColor={G}>
          <CompliancePanel onModal={openModal} />
        </Panel>
        <Panel title="Lock & Mint Portfolio">
          <PortfolioPanel onModal={openModal} />
        </Panel>
        <Panel title="pCC Position" tagColor={P}>
          <PCCPanel onModal={openModal} />
        </Panel>
        <Panel title="Loan Positions" tag="LIVE" tagColor={G}>
          <LoanPositionPanel_BB onModal={openModal} />
        </Panel>
        <Panel title="Loan Market" tagColor={B}>
          <LoanMarketPanel_BB onModal={openModal} />
        </Panel>
        <Panel title="Vesting Tracker" tagColor={W}>
          <VestingPanel onModal={openModal} />
        </Panel>
        <Panel title="Aggregate Lock View" tagColor={G}>
          <AggregatePanel />
        </Panel>
        <Panel title="Risk Monitor" tagColor={G}>
          <RiskPanel />
        </Panel>
        <Panel title="Yield Vaults">
          <YieldPanel />
        </Panel>
        <Panel title="Adapters">
          <AdapterPanel />
        </Panel>
        <Panel title="Foundation Report" tag="CIP-0105" tagColor={G}>
          <FoundationPanel onModal={openModal} />
        </Panel>
      </div>

      {/* ── Modals (unchanged, real) ── */}
      <ComplianceDepositModal isOpen={modal.type === 'deposit' || modal.type === 'lock'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} initialTab={modal.type === 'lock' ? 'lock' : 'deposit'} />
      <WithdrawModal isOpen={modal.type === 'withdraw'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <MintPCCModal isOpen={modal.type === 'mint'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <BurnPCCModal isOpen={modal.type === 'burn'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <BorrowModal isOpen={modal.type === 'borrow'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      <RepayModal isOpen={modal.type === 'repay'} onClose={closeModal} loan={modal.data} onSuccess={handleSuccess} />
      <LendModal isOpen={modal.type === 'lend'} onClose={closeModal} loanRequest={modal.data} onSuccess={handleSuccess} />
      <UnlockModal isOpen={modal.type === 'unlock'} onClose={closeModal} complianceSummary={complianceSummary} onSuccess={handleSuccess} />
      {modal.type === 'export' && <ComplianceExportModal complianceSummary={complianceSummary} onClose={closeModal} />}
    </div>
  );
}
