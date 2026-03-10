import { useState } from 'react';
const { damlApi } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');
import { useHelixData } from '../../context/HelixDataContext';
import { getAccruedDebt } from '../../utils/helixMath';
import BorrowModal from '../Vault/BorrowModal';
import RepayModal from '../Vault/RepayModal';
import DepositCollateralModal from '../Vault/DepositCollateralModal';
import WithdrawCollateralModal from '../Vault/WithdrawCollateralModal';
import LiquidateModal from '../Vault/LiquidateModal';
import UpdateCollateralValueModal from '../Vault/UpdateCollateralValueModal';
import Panel from './Panel';

export default function VaultsTable() {
  const { vaults, loading, error } = useHelixData();
  const [actionModal, setActionModal] = useState(null);
  const [selectedVault, setSelectedVault] = useState(null);

  const calculateRatio = (vault) => {
    const collateralValue = parseFloat(vault.payload.collateralValue);
    const principal = parseFloat(vault.payload.debtAmount ?? 0);
    const rate = parseFloat(vault.payload.borrowRate ?? 0);
    const lastAccrual = vault.payload.lastAccrualTime ? new Date(vault.payload.lastAccrualTime).getTime() : Date.now();
    const accruedDebt = getAccruedDebt(principal, rate, lastAccrual, Date.now());
    if (accruedDebt === 0) return Infinity;
    return collateralValue / accruedDebt;
  };

  const getAccruedDebtForVault = (vault) => {
    const principal = parseFloat(vault.payload.debtAmount ?? 0);
    const rate = parseFloat(vault.payload.borrowRate ?? 0);
    const lastAccrual = vault.payload.lastAccrualTime ? new Date(vault.payload.lastAccrualTime).getTime() : Date.now();
    return getAccruedDebt(principal, rate, lastAccrual, Date.now());
  };

  const getRatioColor = (ratio, minRatio) => {
    if (ratio >= minRatio * 1.5) return 'text-success';
    if (ratio >= minRatio * 1.1) return 'text-warning';
    if (ratio >= minRatio) return 'text-warning';
    return 'text-danger';
  };

  const getRatioIndicator = (ratio, minRatio) => {
    if (ratio >= minRatio * 1.5) return '●';
    if (ratio >= minRatio * 1.1) return '●';
    if (ratio >= minRatio) return '●';
    return '●';
  };

  const formatParty = (party) => {
    if (!party) return '';
    const match = party.match(/^([^:]+)::/);
    return match ? match[1] : party;
  };

  const currentParty = damlApi.getCurrentParty();
  const isOwner = (vault) => currentParty && vault.payload.owner === currentParty.identifier;
  const isLiquidator = (vault) => currentParty && Array.isArray(vault.payload.liquidators) && vault.payload.liquidators.includes(currentParty.identifier);
  const isProtocol = (vault) => currentParty && vault.payload.protocol === currentParty.identifier;
  const isLiquidatable = (vault) => {
    const accruedDebt = getAccruedDebtForVault(vault);
    if (accruedDebt <= 0) return false;
    const val = parseFloat(vault.payload.collateralValue);
    const min = parseFloat(vault.payload.minCollateralizationRatio);
    return val / accruedDebt < min;
  };

  const openAction = (vault, action) => {
    setSelectedVault(vault);
    setActionModal(action);
  };

  const closeAction = () => {
    setActionModal(null);
    setSelectedVault(null);
  };

  const onActionSuccess = () => {
    closeAction();
  };

  const content = loading ? (
    <div className="text-secondary text-sm font-sans">Loading vaults...</div>
  ) : error ? (
    <div className="text-danger text-sm font-sans">Error: {error}</div>
  ) : vaults.length === 0 ? (
    <div className="py-6 space-y-2">
      <p className="text-foreground text-sm font-sans">No vaults yet</p>
      <p className="text-secondary text-sm font-sans">Create a vault to deposit CC collateral and begin borrowing</p>
    </div>
  ) : (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-secondary text-xs font-sans border-b border-border">
            <th className="pb-2 pr-3 font-medium">Vault ID</th>
            <th className="pb-2 pr-3 font-medium">Owner</th>
            <th className="pb-2 pr-3 font-medium">Collateral</th>
            <th className="pb-2 pr-3 font-medium">Value</th>
            <th className="pb-2 pr-3 font-medium">Debt</th>
            <th className="pb-2 pr-3 font-medium">Ratio</th>
            <th className="pb-2 pr-3 font-medium">Status</th>
            <th className="pb-2 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {vaults.map((vault) => {
            const ratio = calculateRatio(vault);
            const minRatio = parseFloat(vault.payload.minCollateralizationRatio);
            const principal = parseFloat(vault.payload.debtAmount ?? 0);
            const accruedDebt = getAccruedDebtForVault(vault);
            const interest = accruedDebt - principal;
            const ratioPercent = ratio === Infinity ? '∞' : (ratio * 100).toFixed(0) + '%';

            return (
              <tr key={vault.contractId} className="border-b border-border hover:bg-panel-hover transition-colors">
                <td className="py-2 pr-3 font-mono text-foreground">{vault.payload.vaultId}</td>
                <td className="py-2 pr-3 font-sans text-secondary">{formatParty(vault.payload.owner)}</td>
                <td className="py-2 pr-3 font-mono text-foreground">
                  {parseFloat(vault.payload.collateralAmount).toFixed(2)} {vault.payload.collateralAsset}
                </td>
                <td className="py-2 pr-3 font-mono text-foreground">
                  ${parseFloat(vault.payload.collateralValue).toLocaleString()}
                </td>
                <td className="py-2 pr-3">
                  <span className="font-mono text-foreground">${accruedDebt.toLocaleString(undefined, { maximumFractionDigits: 2 })} {vault.payload.debtAsset}</span>
                  {interest > 1 && (
                    <span className="font-mono text-success text-xs ml-1">+${interest.toFixed(2)}</span>
                  )}
                </td>
                <td className={`py-2 pr-3 font-mono font-medium ${getRatioColor(ratio, minRatio)}`}>
                  {ratioPercent}
                </td>
                <td className={`py-2 pr-3 font-mono ${getRatioColor(ratio, minRatio)}`}>
                  {getRatioIndicator(ratio, minRatio)}
                </td>
                <td className="py-2">
                  <div className="flex flex-wrap gap-1">
                    {isOwner(vault) && (
                      <>
                        <button
                          type="button"
                          onClick={() => openAction(vault, 'borrow')}
                          className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
                        >
                          Borrow
                        </button>
                        <button
                          type="button"
                          onClick={() => openAction(vault, 'repay')}
                          disabled={accruedDebt === 0}
                          className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          Repay
                        </button>
                        <button
                          type="button"
                          onClick={() => openAction(vault, 'deposit')}
                          className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
                        >
                          Deposit
                        </button>
                        <button
                          type="button"
                          onClick={() => openAction(vault, 'withdraw')}
                          className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
                        >
                          Withdraw
                        </button>
                      </>
                    )}
                    {isLiquidator(vault) && isLiquidatable(vault) && (
                      <button
                        type="button"
                        onClick={() => openAction(vault, 'liquidate')}
                        className="px-2 py-1 text-xs font-sans border border-danger rounded text-danger hover:bg-danger/10 transition-colors"
                      >
                        Liquidate
                      </button>
                    )}
                    {isProtocol(vault) && (
                      <button
                        type="button"
                        onClick={() => openAction(vault, 'updateValue')}
                        className="px-2 py-1 text-xs font-sans border border-border rounded hover:border-accent hover:text-accent transition-colors"
                      >
                        Update value
                      </button>
                    )}
                    {!isOwner(vault) && !isLiquidator(vault) && !isProtocol(vault) && (
                      <span className="text-muted text-xs font-sans">—</span>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <div id="vaults-panel">
        <Panel title="Vaults">
          {content}
        </Panel>
      </div>

      {actionModal === 'borrow' && (
        <BorrowModal
          isOpen
          onClose={closeAction}
          onSuccess={onActionSuccess}
          vault={selectedVault}
        />
      )}
      {actionModal === 'repay' && (
        <RepayModal
          isOpen
          onClose={closeAction}
          onSuccess={onActionSuccess}
          vault={selectedVault}
        />
      )}
      {actionModal === 'deposit' && (
        <DepositCollateralModal
          isOpen
          onClose={closeAction}
          onSuccess={onActionSuccess}
          vault={selectedVault}
        />
      )}
      {actionModal === 'withdraw' && (
        <WithdrawCollateralModal
          isOpen
          onClose={closeAction}
          onSuccess={onActionSuccess}
          vault={selectedVault}
        />
      )}
      {actionModal === 'liquidate' && (
        <LiquidateModal
          isOpen
          onClose={closeAction}
          onSuccess={onActionSuccess}
          vault={selectedVault}
        />
      )}
      {actionModal === 'updateValue' && (
        <UpdateCollateralValueModal
          isOpen
          onClose={closeAction}
          onSuccess={onActionSuccess}
          vault={selectedVault}
        />
      )}
    </>
  );
}
