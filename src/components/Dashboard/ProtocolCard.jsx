import { useState, useEffect } from 'react';
const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');

export default function ProtocolCard() {
  const [params, setParams] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchParams();
  }, []);

  const fetchParams = async () => {
    try {
      setLoading(true);
      const contracts = await damlApi.query(TEMPLATES.VaultParameters);
      if (contracts.length > 0) {
        setParams(contracts[0].payload);
      }
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-secondary text-sm font-sans">Loading protocol settings...</div>
    );
  }

  if (error) {
    return (
      <div className="text-danger text-sm font-sans">Error: {error}</div>
    );
  }

  if (!params) {
    return (
      <div className="text-secondary text-sm font-sans">No protocol parameters found</div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div>
        <div className="text-secondary text-xs font-sans mb-0.5">Borrow Rate</div>
        <div className="text-base font-mono text-foreground">
          {params.fixedBorrowRate != null && !Number.isNaN(parseFloat(params.fixedBorrowRate))
            ? (parseFloat(params.fixedBorrowRate) * 100).toFixed(1) + '% APY'
            : '—'}
        </div>
      </div>
      <div>
        <div className="text-secondary text-xs font-sans mb-0.5">Min Collateral Ratio</div>
        <div className="text-base font-mono text-foreground">{(parseFloat(params.minCollateralizationRatio) * 100).toFixed(0)}%</div>
      </div>
      <div>
        <div className="text-secondary text-xs font-sans mb-0.5">Liquidation Bonus</div>
        <div className="text-base font-mono text-foreground">{(parseFloat(params.liquidationBonus) * 100).toFixed(0)}%</div>
      </div>
      <div>
        <div className="text-secondary text-xs font-sans mb-0.5">Supported Collateral</div>
        <div className="text-base font-mono text-foreground">{params.supportedCollateralAssets.join(', ')}</div>
      </div>
      <div>
        <div className="text-secondary text-xs font-sans mb-0.5">Borrow Asset</div>
        <div className="text-base font-mono text-foreground">{params.borrowAsset}</div>
      </div>
    </div>
  );
}
