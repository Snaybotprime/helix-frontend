import { useState } from 'react';

const YIELD_ASSETS = [
  { key: 'hstETH', label: 'hstETH', description: 'Helix Staked ETH' },
  { key: 'CBTC', label: 'CBTC', description: 'Canton BTC' },
  { key: 'USDC', label: 'USDC', description: 'USD Coin' },
];

const CIP_TIERS = [
  { tier: 1, percentage: 70, label: 'Tier 1 — 70% Lock', multiplier: '1.0×' },
  { tier: 2, percentage: 45, label: 'Tier 2 — 45% Lock', multiplier: '0.6×' },
  { tier: 3, percentage: 35, label: 'Tier 3 — 35% Lock', multiplier: '0.4×' },
];

function ComplianceConfig({ config, onChange, userParty }) {
  const displayPartyId = userParty ?? config.svPartyId ?? '';
  return (
    <div className="space-y-8">
      <div>
        <label className="block text-xs font-mono text-secondary mb-3 tracking-wider">
          SUPER VALIDATOR PARTY ID
        </label>
        <input
          type="text"
          value={displayPartyId}
          readOnly
          className="w-full bg-panel-hover border border-border rounded px-4 py-3 text-foreground font-mono text-sm focus:outline-none cursor-default opacity-90"
          aria-label="Super Validator Party ID (read-only)"
        />
        <p className="text-muted text-xs font-sans mt-2">
          Your Super Validator identity (logged-in session). Lifetime earnings will be queried automatically.
        </p>
      </div>

      <div>
        <label className="block text-xs font-mono text-secondary mb-3 tracking-wider">
          CIP-0105 LOCK TIER
        </label>
        <div className="grid grid-cols-2 gap-3">
          {CIP_TIERS.map((t) => (
            <button
              key={t.tier}
              type="button"
              onClick={() =>
                onChange({
                  ...config,
                  lockTier: t.tier,
                  lockPercentage: t.percentage / 100,
                })}
              className={`text-left p-4 rounded border transition-all duration-200 ${
                config.lockTier === t.tier
                  ? 'border-accent bg-panel-hover'
                  : 'border-border bg-panel hover:border-secondary'
              }`}
            >
              <div className="text-foreground text-sm font-sans">{t.label}</div>
              <div className="text-muted text-xs font-mono mt-1">
                Weight:
                {' '}
                {t.multiplier}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-mono text-secondary mb-3 tracking-wider">
          INITIAL CC TO LOCK
        </label>
        <input
          type="text"
          inputMode="decimal"
          value={config.lockAmount ?? ''}
          onChange={(e) => onChange({ ...config, lockAmount: e.target.value })}
          placeholder="0.00"
          className="w-full bg-panel border border-border rounded px-4 py-3 text-foreground font-mono text-sm focus:outline-none focus:border-accent transition-colors placeholder:text-muted"
        />
        <p className="text-muted text-xs font-sans mt-2">
          Amount of CC to lock initially. Must be greater than zero.
        </p>
      </div>
    </div>
  );
}

function YieldConfig({ config, onChange }) {
  return (
    <div className="space-y-8">
      <div>
        <label className="block text-xs font-mono text-secondary mb-3 tracking-wider">
          ASSET
        </label>
        <div className="grid grid-cols-3 gap-3">
          {YIELD_ASSETS.map((asset) => (
            <button
              key={asset.key}
              type="button"
              onClick={() => onChange({ ...config, asset: asset.key })}
              className={`text-left p-4 rounded border transition-all duration-200 ${
                config.asset === asset.key
                  ? 'border-accent bg-panel-hover'
                  : 'border-border bg-panel hover:border-secondary'
              }`}
            >
              <div className="text-foreground text-sm font-mono">{asset.label}</div>
              <div className="text-muted text-xs font-sans mt-1">
                {asset.description}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-mono text-secondary mb-3 tracking-wider">
          INITIAL DEPOSIT
        </label>
        <div className="relative">
          <input
            type="number"
            value={config.depositAmount || ''}
            onChange={(e) => onChange({ ...config, depositAmount: e.target.value })}
            placeholder="0.00"
            min="0"
            step="0.01"
            className="w-full bg-panel border border-border rounded px-4 py-3 text-foreground font-mono text-sm focus:outline-none focus:border-accent transition-colors placeholder:text-muted pr-20"
          />
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted text-xs font-mono">
            {config.asset || '—'}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function ConfigurationStep({ vaultType, config, onChange, userParty }) {
  const [localConfig, setLocalConfig] = useState(config);

  const handleChange = (next) => {
    setLocalConfig(next);
    onChange(next);
  };

  return (
    <div className="w-full max-w-2xl">
      <div className="mb-12">
        <div className="text-accent text-xs font-mono mb-3 tracking-widest">
          {vaultType === 'compliance' ? 'COMPLIANCE VAULT' : 'YIELD VAULT'}
        </div>
        <h1 className="text-3xl font-sans font-semibold text-foreground tracking-tight mb-3">
          Configure
        </h1>
        <p className="text-secondary text-base font-sans">
          {vaultType === 'compliance'
            ? 'Set your validator identity and lock parameters.'
            : 'Select an asset and initial deposit amount.'}
        </p>
      </div>

      {vaultType === 'compliance' ? (
        <ComplianceConfig config={localConfig} onChange={handleChange} userParty={userParty} />
      ) : (
        <YieldConfig config={localConfig} onChange={handleChange} />
      )}
    </div>
  );
}

