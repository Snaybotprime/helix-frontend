import { useState } from 'react';

const VAULT_TYPES = [
  {
    key: 'compliance',
    label: 'COMPLIANCE VAULT',
    title: 'Canton Coin (CC)',
    description:
      'CIP-0105 tiered locking. Mint pCC against locked CC. Foundation compliance reporting.',
    details: [
      'Lock CC at configurable tiers (10–70%)',
      'Linear 365-day vesting on unlock',
      'pCC minting 1:1 against locked CC',
      'Foundation compliance snapshots',
    ],
  },
  {
    key: 'yield',
    label: 'YIELD VAULT',
    title: 'hstETH · CBTC · USDC',
    description:
      'Multi-asset adapter vault. Morpho-style yield routing across DeFi sources.',
    details: [
      'Deposit hstETH, CBTC, or USDC',
      'Pro-rata share-based accounting',
      'Adapter-routed yield strategies',
      'Protocol-enforced allocation caps',
    ],
  },
];

export default function VaultTypeStep({ selectedType, onSelect }) {
  const [hoveredType, setHoveredType] = useState(null);

  return (
    <div className="w-full max-w-3xl">
      <div className="mb-12">
        <h1 className="text-3xl font-sans font-semibold text-foreground tracking-tight mb-3">
          Deploy Your Vault
        </h1>
        <p className="text-secondary text-base font-sans">
          Choose your vault archetype. Each serves a different purpose in the Canton ecosystem.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {VAULT_TYPES.map((vault) => {
          const isSelected = selectedType === vault.key;
          const isHovered = hoveredType === vault.key;
          const showDetails = isSelected;

          return (
            <button
              key={vault.key}
              type="button"
              onClick={() => onSelect(vault.key)}
              onMouseEnter={() => setHoveredType(vault.key)}
              onMouseLeave={() => setHoveredType(null)}
              className={`text-left p-8 rounded-lg border-2 transition-all duration-300 ${
                isSelected
                  ? 'border-accent bg-panel-hover'
                  : 'border-border bg-panel hover:border-secondary'
              }`}
            >
              <div className="text-accent text-xs font-mono mb-3 tracking-widest">
                {vault.label}
              </div>
              <div className="text-foreground text-lg font-sans font-medium mb-2">
                {vault.title}
              </div>
              <div className="text-secondary text-sm font-sans mb-4 leading-relaxed">
                {vault.description}
              </div>

              <div
                className={`overflow-hidden transition-all duration-500 ${
                  showDetails ? 'max-h-48 opacity-100' : 'max-h-0 opacity-0'
                }`}
              >
                <div className="pt-4 border-t border-border">
                  {vault.details.map((detail) => (
                    <div key={detail} className="flex items-start gap-2 mb-2">
                      <span className="text-accent text-xs mt-0.5">›</span>
                      <span className="text-muted text-xs font-sans">{detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

