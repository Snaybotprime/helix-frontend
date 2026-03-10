import { useState } from 'react';
const { damlApi } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');
import { createVault, queryVaults } from '../../services/damlApiVaultWrappers';
import { useTickerData } from '../../hooks/useTickerData';

const ROLE_OPTIONS = [
  {
    value: 'borrower',
    label: 'Borrow',
    description: 'Collateralize CC to borrow USDC. Preserve governance while accessing liquidity.',
  },
  {
    value: 'lender',
    label: 'Lend',
    description: 'Deposit USDC and fund loan requests. Earn yield on your capital.',
  },
];

const STEP_ROLE = 1;
const STEP_VAULT = 2;
const STEP_ENTER = 3;

export default function OnboardingModal({ onComplete, vaultParamsCid }) {
  const { data: tickerData } = useTickerData();
  const [step, setStep] = useState(STEP_ROLE);
  const [selectedRole, setSelectedRole] = useState(null);
  const [ccAmount, setCcAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const step2Asset = selectedRole === 'lender' ? 'USDC' : 'CC';
  const assetPrice = tickerData?.pricesByAsset?.[step2Asset] ?? (step2Asset === 'CC' ? tickerData?.ccPrice : null);
  const price = assetPrice != null ? parseFloat(assetPrice) : null;
  const collateralValue = ccAmount && price != null && price > 0
    ? (parseFloat(ccAmount) * price).toString()
    : '';

  const handleSelectRole = (role) => {
    if (loading) return;
    setSelectedRole(role);
    setError(null);
  };

  const handleContinueFromRole = async () => {
    if (!selectedRole || loading) return;
    setError(null);
    setLoading(true);
    try {
      const currentParty = damlApi.getCurrentParty();
      if (!currentParty) throw new Error('Current party not found');
      const vaults = await queryVaults();
      const hasVault = Array.isArray(vaults) && vaults.some(
        (v) => v.payload && v.payload.owner === currentParty.identifier
      );
      setStep(hasVault ? STEP_ENTER : STEP_VAULT);
    } catch (err) {
      setError(err?.message ?? 'Failed to check vaults');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateVault = async () => {
    if (!ccAmount || parseFloat(ccAmount) <= 0 || loading || !vaultParamsCid) return;
    const value = collateralValue || ccAmount;
    if (!value || parseFloat(value) <= 0) return;
    if (price == null || price <= 0) {
      setError(`${step2Asset} price not available. Please wait and try again.`);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const party = damlApi.getCurrentParty();
      if (!party) throw new Error('Current party not found');
      await createVault(vaultParamsCid, {
        user: party.identifier,
        vaultId: `vault-${Date.now()}`,
        collateralAsset: step2Asset,
        collateralAmount: ccAmount,
        collateralValue: value,
        initialBorrowAmount: '0',
      });
      setStep(STEP_ENTER);
    } catch (err) {
      setError(err?.message ?? 'Failed to create vault');
    } finally {
      setLoading(false);
    }
  };

  const handleEnterTerminal = async () => {
    if (!selectedRole || loading) return;
    setLoading(true);
    setError(null);
    try {
      const party = damlApi.getCurrentParty()?.identifier;
      if (!party) throw new Error('Current party not found');
      if (!vaultParamsCid) throw new Error('Vault parameters contract not found');
      await damlApi.exerciseCreateUserPreferences(vaultParamsCid, party, selectedRole, []);
      onComplete?.(selectedRole);
    } catch (err) {
      setError(err?.message ?? 'Failed to initialize user preferences');
    } finally {
      setLoading(false);
    }
  };

  const renderStep1 = () => (
    <>
      <header className="mb-8">
        <h1 className="text-accent font-sans font-semibold text-2xl">Helix Terminal</h1>
        <p className="text-secondary font-sans text-sm mt-1">Select your role to get started</p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ROLE_OPTIONS.map((option) => {
          const selected = selectedRole === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => handleSelectRole(option.value)}
              className={`p-4 bg-panel-hover border text-left transition-colors ${selected ? 'border-accent' : 'border-border hover:border-accent'}`}
            >
              <h2 className="text-accent font-sans text-sm font-semibold">{option.label}</h2>
              <p className="text-secondary font-sans text-sm mt-2">{option.description}</p>
              <p className="text-muted font-mono text-xs mt-4 uppercase tracking-wide">{option.value}</p>
            </button>
          );
        })}
      </div>
      <div className="mt-8">
        <button
          type="button"
          onClick={handleContinueFromRole}
          disabled={!selectedRole || loading}
          className="px-3 py-1.5 bg-accent text-canvas font-mono text-xs hover:opacity-90 transition-opacity rounded disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Checking...' : 'Continue'}
        </button>
        {error && <p className="mt-2 text-danger text-sm font-sans">{error}</p>}
      </div>
    </>
  );

  const renderStep2 = () => (
    <>
      <header className="mb-8">
        <h1 className="text-accent font-sans font-semibold text-2xl">Create Vault</h1>
        <p className="text-secondary font-sans text-sm mt-1">Deposit initial {step2Asset} collateral</p>
      </header>
      <div className="space-y-4 max-w-sm">
        <div>
          <label className="block text-secondary text-xs font-sans mb-1.5">Initial {step2Asset} Collateral</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={ccAmount}
            onChange={(e) => setCcAmount(e.target.value)}
            placeholder="e.g., 1000"
            className="w-full bg-panel-hover border border-border rounded px-3 py-2.5 focus:border-accent focus:outline-none font-mono text-foreground placeholder:text-muted"
          />
        </div>
        {price != null && ccAmount && parseFloat(ccAmount) > 0 && (
          <p className="text-muted text-xs font-sans">
            ~${(parseFloat(ccAmount) * price).toLocaleString(undefined, { maximumFractionDigits: 2 })} USD
          </p>
        )}
      </div>
      <div className="mt-8">
        <button
          type="button"
          onClick={handleCreateVault}
          disabled={loading || !ccAmount || parseFloat(ccAmount) <= 0 || price == null}
          className="px-3 py-1.5 bg-accent text-canvas font-mono text-xs hover:opacity-90 transition-opacity rounded disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Creating vault...' : 'Create Vault'}
        </button>
        {error && <p className="mt-2 text-danger text-sm font-sans">{error}</p>}
      </div>
    </>
  );

  const renderStep3 = () => (
    <>
      <header className="mb-8">
        <h1 className="text-accent font-sans font-semibold text-2xl">Ready</h1>
        <p className="text-secondary font-sans text-sm mt-1">Enter the terminal to start</p>
      </header>
      <div className="mt-8">
        <button
          type="button"
          onClick={handleEnterTerminal}
          disabled={loading}
          className="px-3 py-1.5 bg-accent text-canvas font-mono text-xs hover:opacity-90 transition-opacity rounded disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Initializing...' : 'Enter Terminal'}
        </button>
        {error && <p className="mt-2 text-danger text-sm font-sans">{error}</p>}
      </div>
    </>
  );

  return (
    <div className="fixed inset-0 bg-canvas z-50 flex items-center justify-center px-6 py-8">
      <div className="w-full max-w-6xl">
        {step === STEP_ROLE && renderStep1()}
        {step === STEP_VAULT && renderStep2()}
        {step === STEP_ENTER && renderStep3()}
      </div>
    </div>
  );
}
