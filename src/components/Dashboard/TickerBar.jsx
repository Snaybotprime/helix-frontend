import { useRef, useEffect, useState } from 'react';
import { useTickerData } from '../../hooks/useTickerData';

const FLASH_DURATION_MS = 1000;

function TickerMetric({ label, value, flash }) {
  const flashClass = flash === 'up' ? 'text-success' : flash === 'down' ? 'text-danger' : '';
  return (
    <div className="flex flex-col items-center min-w-0">
      <span className="text-secondary text-xs font-sans truncate">{label}</span>
      <span
        className={`font-mono text-sm text-foreground transition-colors ${flashClass}`}
        style={{ transitionDuration: '1s' }}
      >
        {value}
      </span>
    </div>
  );
}

export default function TickerBar() {
  const { data, loading } = useTickerData();
  const prevDataRef = useRef(null);
  const [flash, setFlash] = useState({
    tvl: null,
    totalDebt: null,
    accruedInterest: null,
    utilization: null,
    borrowRate: null,
    positions: null,
    userCCBalance: null,
  });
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
    compare('accruedInterest', data.accruedInterest);
    compare('utilization', data.utilization);
    compare('borrowRate', data.borrowRate);
    compare('positions', data.activeVaults);
    compare('userCCBalance', data.userCCBalance);

    if (Object.keys(newFlash).length > 0) {
      setFlash((f) => ({ ...f, ...newFlash }));
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        setFlash({
          tvl: null,
          totalDebt: null,
          accruedInterest: null,
          utilization: null,
          borrowRate: null,
          positions: null,
          userCCBalance: null,
        });
      }, FLASH_DURATION_MS);
    }

    prevDataRef.current = { ...data, positions: data.activeVaults };

    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [data, loading]);

  if (loading) {
    return (
      <div className="sticky top-[3.25rem] z-40 h-9 px-4 flex items-center justify-center border-b border-border bg-canvas text-foreground text-xs font-sans">
        Loading ticker...
      </div>
    );
  }

  const metrics = [
    { key: 'tvl', label: 'TVL', value: `$${data.tvl.toLocaleString(undefined, { maximumFractionDigits: 0 })}` },
    { key: 'totalDebt', label: 'Total Debt', value: `$${data.totalDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })}` },
    { key: 'accruedInterest', label: 'Accrued Interest', value: `$${data.accruedInterest.toLocaleString(undefined, { maximumFractionDigits: 2 })}` },
    {
      key: 'utilization',
      label: 'Utilization',
      value: `${data.utilization.toFixed(1)}%`,
    },
    {
      key: 'borrowRate',
      label: 'Borrow Rate',
      value: data.borrowRate != null ? `${(data.borrowRate * 100).toFixed(1)}% APY` : '—',
    },
    { key: 'positions', label: 'Positions', value: String(data.activeVaults) },
    { key: 'ccPrice', label: 'CC', value: data.ccPrice != null ? `$${data.ccPrice.toFixed(4)}` : '—' },
    { key: 'pccRatio', label: 'pCC/CC', value: data.pccRatio != null ? data.pccRatio.toFixed(2) : '—' },
    { key: 'userCCBalance', label: 'CC Balance', value: `${(data.userCCBalance ?? 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} CC` },
  ];

  return (
    <div className="sticky top-[3.25rem] z-40 h-10 px-3 flex items-center justify-around gap-3 border-b border-border bg-panel shadow-sm">
      {metrics.map(({ key, label, value }) => (
        <TickerMetric key={key} label={label} value={value} flash={flash[key]} />
      ))}
    </div>
  );
}
