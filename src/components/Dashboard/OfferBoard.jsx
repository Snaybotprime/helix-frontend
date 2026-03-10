import { useEffect, useMemo, useState } from 'react';
const { damlApi, TEMPLATES } = process.env.REACT_APP_API_VERSION === 'v2'
  ? require('../../services/damlApiV2.js')
  : require('../../services/damlApi.js');

const POLL_INTERVAL_MS = 15000;

function truncateId(value) {
  const s = String(value ?? '');
  if (s.length <= 8) return s;
  return `${s.slice(0, 8)}...`;
}

function parseNumber(value) {
  const n = parseFloat(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function formatAmount(value) {
  return parseNumber(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

function formatRate(value) {
  const rate = parseNumber(value);
  const pct = rate * 100;
  const bps = Math.round(rate * 10000);
  return `${pct.toFixed(2)}% (${bps} bps)`;
}

export default function OfferBoard({
  currentParty,
  actionInFlight,
  onActionStart,
  onActionEnd,
  onActionError,
  lenderOfferTemplate = null,
}) {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [maxAmount, setMaxAmount] = useState('');
  const [minRatePct, setMinRatePct] = useState('');
  const [minRatio, setMinRatio] = useState('1.5');
  const [maxDurationDays, setMaxDurationDays] = useState('30');
  const [note, setNote] = useState('');

  useEffect(() => {
    let cancelled = false;

    if (!lenderOfferTemplate) {
      setOffers([]);
      setLoading(false);
      setLoadError(null);
      return () => {
        cancelled = true;
      };
    }

    const fetchOffers = async () => {
      try {
        if (!cancelled) setLoading(true);
        const contracts = await damlApi.query(lenderOfferTemplate);
        if (cancelled) return;
        setOffers(Array.isArray(contracts) ? contracts : []);
        setLoadError(null);
      } catch (err) {
        if (cancelled) return;
        setLoadError(err?.message ?? 'Failed to load lender offers');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchOffers();
    const interval = setInterval(fetchOffers, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [lenderOfferTemplate]);

  const rateBpsHint = useMemo(() => {
    const ratePct = parseNumber(minRatePct);
    const bps = Math.round(ratePct * 100);
    return `${ratePct.toFixed(2)}% = ${bps} bps`;
  }, [minRatePct]);

  const handleAccept = async (offer) => {
    try {
      onActionStart?.();
      const vaultParams = await damlApi.query(TEMPLATES.VaultParameters);
      const vaultParamsCid = vaultParams?.[0]?.contractId;
      const borrowerVaults = await damlApi.query(TEMPLATES.Vault);
      const borrowerVault = borrowerVaults.find(
        v => v.payload.owner === currentParty.identifier
      );
      if (!borrowerVault) throw new Error('No borrower vault available');
      await damlApi.acceptLenderOffer(offer.contractId, {
        borrower: currentParty.identifier,
        vaultCid: borrowerVault.contractId,
        loanAmount: parseFloat(offer.payload.remainingAmount ?? offer.payload.maxAmount),
        borrowerNote: null,
        currentTime: new Date().toISOString(),
      });
    } catch (err) {
      onActionError?.(err?.message ?? 'Failed to accept offer');
    } finally {
      onActionEnd?.();
    }
  };

  const handleSubmitOffer = async (event) => {
    event.preventDefault();

    const lender = currentParty?.identifier;
    const parsedMaxAmount = parseNumber(maxAmount);
    const parsedMinRatePct = parseNumber(minRatePct);
    const parsedMinRatio = parseNumber(minRatio);
    const parsedMaxDurationDays = parseInt(maxDurationDays, 10);

    if (!lender) {
      onActionError?.('Current party not found');
      return;
    }
    if (parsedMaxAmount <= 0) {
      onActionError?.('Max amount must be a positive number');
      return;
    }
    if (parsedMinRatePct < 0) {
      onActionError?.('Min rate % must be zero or greater');
      return;
    }
    if (parsedMinRatio <= 0) {
      onActionError?.('Min collateral ratio must be greater than zero');
      return;
    }
    if (!Number.isFinite(parsedMaxDurationDays) || parsedMaxDurationDays <= 0) {
      onActionError?.('Max duration days must be a positive integer');
      return;
    }

    const now = new Date();
    const expiry = new Date(now.getTime() + parsedMaxDurationDays * 24 * 60 * 60 * 1000);
    const args = {
      lender,
      maxAmount: parsedMaxAmount,
      minRate: parsedMinRatePct / 100,
      minCollateralizationRatio: parsedMinRatio,
      maxDurationDays: parsedMaxDurationDays,
      debtAsset: 'USDC',
      lenderNote: note.trim() ? note.trim() : null,
      createdAt: now.toISOString(),
      expiry: expiry.toISOString(),
    };

    try {
      onActionStart?.();
      const vaultParams = await damlApi.query(TEMPLATES.VaultParameters);
      const vaultParamsCid = vaultParams?.[0]?.contractId;
      if (!vaultParamsCid) throw new Error('VaultParameters not found');
      await damlApi.createLenderOffer(vaultParamsCid, {
        lender: currentParty.identifier,
        offerId: `offer_${Date.now()}`,
        maxAmount: parseFloat(maxAmount),
        minRate: parseFloat(minRatePct) / 100,
        minCollateralizationRatio: parseFloat(minRatio),
        maxDurationDays: parseInt(maxDurationDays, 10),
        debtAsset: 'USDC',
        lenderNote: note?.trim() || null,
        expiryDays: 30,
      });
      setMaxAmount('');
      setMinRatePct('');
      setMinRatio('1.5');
      setMaxDurationDays('30');
      setNote('');
    } catch (err) {
      onActionError?.(err?.message ?? 'Failed to post offer');
    } finally {
      onActionEnd?.();
    }
  };

  return (
    <div className="space-y-4">
      <section>
        <h3 className="text-secondary text-xs font-sans uppercase tracking-wide mb-2">Offer Board</h3>
        {!lenderOfferTemplate ? (
          <div className="text-muted text-sm font-sans">
            Offer Board coming soon — template not yet wired.
          </div>
        ) : loading ? (
          <div className="text-secondary text-sm font-sans">Loading offers...</div>
        ) : loadError ? (
          <div className="text-danger text-sm font-sans">Error: {loadError}</div>
        ) : offers.length === 0 ? (
          <div className="text-muted text-sm font-sans">No active offers</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-secondary text-xs font-sans border-b border-border">
                  <th className="pb-2 pr-3 font-medium">Lender</th>
                  <th className="pb-2 pr-3 font-medium">Max Amount</th>
                  <th className="pb-2 pr-3 font-medium">Min Rate</th>
                  <th className="pb-2 pr-3 font-medium">Min Ratio</th>
                  <th className="pb-2 pr-3 font-medium">Max Duration</th>
                  <th className="pb-2 pr-3 font-medium">Asset</th>
                  <th className="pb-2 pr-3 font-medium">Note</th>
                  <th className="pb-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {offers.map((offer) => {
                  const payload = offer?.payload ?? {};
                  const canAccept = !!currentParty?.identifier && currentParty.identifier !== payload.lender;

                  return (
                    <tr
                      key={offer.contractId}
                      className="border-b border-border hover:bg-panel-hover transition-colors"
                    >
                      <td className="py-1.5 pr-3 font-mono text-foreground">{truncateId(payload.lender)}</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">{formatAmount(payload.maxAmount)}</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">{formatRate(payload.minRate)}</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">{parseNumber(payload.minCollateralizationRatio).toFixed(2)}x</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">{parseInt(payload.maxDurationDays, 10) || 0}d</td>
                      <td className="py-1.5 pr-3 font-mono text-foreground">{payload.debtAsset || '—'}</td>
                      <td className="py-1.5 pr-3 font-sans text-secondary">{payload.lenderNote || '—'}</td>
                      <td className="py-1.5">
                        {canAccept ? (
                          <button
                            type="button"
                            onClick={() => handleAccept(offer)}
                            disabled={actionInFlight}
                            className="px-2 py-1 text-xs font-mono bg-accent text-canvas disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
                          >
                            Accept
                          </button>
                        ) : (
                          <span className="text-muted text-xs font-sans">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {lenderOfferTemplate && (
        <section>
          <h3 className="text-secondary text-xs font-sans uppercase tracking-wide mb-2">Post Offer</h3>
          <form onSubmit={handleSubmitOffer} className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input
              className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-mono text-foreground"
              placeholder="Max Amount"
              value={maxAmount}
              onChange={(e) => setMaxAmount(e.target.value)}
              type="number"
              min="0"
              step="0.01"
            />
            <div className="flex flex-col">
              <input
                className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-mono text-foreground"
                placeholder="Min Rate %"
                value={minRatePct}
                onChange={(e) => setMinRatePct(e.target.value)}
                type="number"
                min="0"
                step="0.01"
              />
              <span className="text-muted text-xs font-sans mt-1">{rateBpsHint}</span>
            </div>
            <input
              className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-mono text-foreground"
              placeholder="Min Collateral Ratio"
              value={minRatio}
              onChange={(e) => setMinRatio(e.target.value)}
              type="number"
              min="0"
              step="0.01"
            />
            <input
              className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-mono text-foreground"
              placeholder="Max Duration Days"
              value={maxDurationDays}
              onChange={(e) => setMaxDurationDays(e.target.value)}
              type="number"
              min="1"
              step="1"
            />
            <input
              className="bg-panel-hover border border-border px-2 py-1.5 text-sm font-sans text-foreground md:col-span-2"
              placeholder="Note (optional)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={actionInFlight}
                className="px-3 py-1.5 text-xs font-mono bg-accent text-canvas disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
              >
                Post Offer
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
