import { useState, useMemo } from 'react';
import { usePortfolioData } from '../../hooks/usePortfolioData';
import Panel from './Panel';

const COLUMNS = [
  { key: 'asset', label: 'Asset' },
  { key: 'chain', label: 'Chain' },
  { key: 'collateral', label: 'Collateral' },
  { key: 'collateralValue', label: 'Value (USD)' },
  { key: 'debt', label: 'Debt' },
  { key: 'healthFactor', label: 'Health' },
  { key: 'yield', label: 'Yield' },
  { key: 'status', label: 'Status' },
];

function getStatusColor(status) {
  if (status === 'Healthy') return 'text-success';
  if (status === 'Warning') return 'text-warning';
  return 'text-danger';
}

function formatValue(key, value) {
  switch (key) {
    case 'collateral':
      return typeof value === 'number' ? value.toFixed(2) : String(value ?? '—');
    case 'collateralValue':
      return typeof value === 'number' ? `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—';
    case 'debt':
      return typeof value === 'number' ? `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—';
    case 'healthFactor':
      return typeof value === 'number' ? `${value.toFixed(0)}%` : '—';
    case 'yield':
      return value != null && !Number.isNaN(value) ? `${(value * 100).toFixed(1)}%` : '—';
    default:
      return String(value ?? '—');
  }
}

export default function PortfolioPanel() {
  const { positions, isLoading, error } = usePortfolioData();
  const [sortKey, setSortKey] = useState('healthFactor');
  const [sortDir, setSortDir] = useState('asc');

  const sortedPositions = useMemo(() => {
    const arr = [...positions];
    arr.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      const cmp = typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va ?? '').localeCompare(String(vb ?? ''));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [positions, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'healthFactor' ? 'asc' : 'asc');
    }
  };

  if (isLoading) {
    return (
      <Panel title="Portfolio">
        <div className="text-secondary text-sm font-sans">Loading portfolio...</div>
      </Panel>
    );
  }

  if (error) {
    return (
      <Panel title="Portfolio">
        <div className="text-danger text-sm font-sans">Error: {error}</div>
      </Panel>
    );
  }

  return (
    <Panel title="Portfolio">
      {positions.length === 0 ? (
        <div className="py-6 space-y-2">
          <p className="text-foreground text-sm font-sans">No positions yet</p>
          <p className="text-secondary text-sm font-sans">Deposit collateral to get started</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-secondary text-xs font-sans border-b border-border">
                {COLUMNS.map(({ key, label }) => (
                  <th
                    key={key}
                    className="pb-2 pr-3 font-medium cursor-pointer hover:text-foreground select-none"
                    onClick={() => handleSort(key)}
                  >
                    {label}
                    {sortKey === key && (
                      <span className="ml-0.5 font-mono">{sortDir === 'asc' ? '▲' : '▼'}</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sortedPositions.map((row) => (
                <tr key={row.id} className="border-b border-border hover:bg-panel-hover transition-colors">
                  <td className="py-1.5 pr-3 font-mono text-foreground">{row.asset}</td>
                  <td className="py-1.5 pr-3 font-sans text-secondary">{row.chain}</td>
                  <td className="py-1.5 pr-3 font-mono text-foreground">{formatValue('collateral', row.collateral)}</td>
                  <td className="py-1.5 pr-3 font-mono text-foreground">{formatValue('collateralValue', row.collateralValue)}</td>
                  <td className="py-1.5 pr-3 font-mono text-foreground">{formatValue('debt', row.debt)}</td>
                  <td className={`py-1.5 pr-3 font-mono font-medium ${getStatusColor(row.status)}`}>
                    {formatValue('healthFactor', row.healthFactor)}
                  </td>
                  <td className="py-1.5 pr-3 font-mono text-foreground">{formatValue('yield', row.yield)}</td>
                  <td className={`py-1.5 pr-3 font-sans font-medium ${getStatusColor(row.status)}`}>
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
