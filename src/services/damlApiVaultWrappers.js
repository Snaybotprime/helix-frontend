const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('./damlApiV2.js')
  : require('./damlApi.js');

export async function createVault(vaultParamsCid, args) {
  return damlApi.exercise(TEMPLATES.VaultParameters, vaultParamsCid, 'CreateVault', args);
}

export async function queryVaults() {
  return damlApi.query(TEMPLATES.Vault);
}

export async function borrowFromVault(vaultCid, args) {
  return damlApi.exercise(TEMPLATES.Vault, vaultCid, 'Borrow', args);
}

export async function repayVault(vaultCid, args) {
  return damlApi.exercise(TEMPLATES.Vault, vaultCid, 'Repay', args);
}

export async function depositCollateral(vaultCid, args) {
  return damlApi.exercise(TEMPLATES.Vault, vaultCid, 'DepositCollateral', args);
}

export async function withdrawCollateral(vaultCid, args) {
  return damlApi.exercise(TEMPLATES.Vault, vaultCid, 'WithdrawCollateral', args);
}

export async function updateCollateralValue(vaultCid, newCollateralValue) {
  return damlApi.exercise(TEMPLATES.Vault, vaultCid, 'UpdateCollateralValue', { newCollateralValue });
}

export async function liquidateVault(vaultCid, args) {
  return damlApi.exercise(TEMPLATES.Vault, vaultCid, 'Liquidate', args);
}

export async function accrueVaultInterest(vaultCid) {
  return damlApi.exercise(TEMPLATES.Vault, vaultCid, 'AccrueInterest', {});
}

export async function cancelLoanRequest(loanRequestCid) {
  return damlApi.exercise(TEMPLATES.LoanRequest, loanRequestCid, 'CancelRequest', {});
}

export async function expireLoanRequest(loanRequestCid) {
  return damlApi.exercise(TEMPLATES.LoanRequest, loanRequestCid, 'ExpireRequest', {});
}

export async function fundLoanRequest(loanRequestCid, args) {
  return damlApi.exercise(TEMPLATES.LoanRequest, loanRequestCid, 'Fund', args);
}

export async function repayFundedVault(fundedVaultCid, args) {
  return damlApi.exercise(TEMPLATES.FundedVault, fundedVaultCid, 'Repay', args);
}

export async function liquidateFundedVault(fundedVaultCid, args) {
  return damlApi.exercise(TEMPLATES.FundedVault, fundedVaultCid, 'Liquidate', args);
}

export async function accrueInterest(fundedVaultCid) {
  return damlApi.exercise(TEMPLATES.FundedVault, fundedVaultCid, 'AccrueInterest', {});
}

export async function accrueInterestByProtocol(fundedVaultCid) {
  return damlApi.exercise(TEMPLATES.FundedVault, fundedVaultCid, 'AccrueInterestByProtocol', {});
}

export async function depositCollateralFunded(fundedVaultCid, args) {
  return damlApi.exercise(TEMPLATES.FundedVault, fundedVaultCid, 'DepositCollateral', args);
}

export async function withdrawCollateralFunded(fundedVaultCid, args) {
  return damlApi.exercise(TEMPLATES.FundedVault, fundedVaultCid, 'WithdrawCollateral', args);
}

export async function updateCollateralValueFunded(fundedVaultCid, newCollateralValue) {
  return damlApi.exercise(TEMPLATES.FundedVault, fundedVaultCid, 'UpdateCollateralValue', { newCollateralValue });
}
