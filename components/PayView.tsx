import type { ReactNode } from 'react';
import CoinGeckoCredit from './CoinGeckoCredit';
import InvoiceDetails from './InvoiceDetails';
import LiquidityWarning from './LiquidityWarning';
import PaidState from './PaidState';
import PaymentQR, { type WalletPayState } from './PaymentQR';
import RateLockBanner from './RateLockBanner';
import TokenPicker from './TokenPicker';
import TokenSafetyBadge from './TokenSafetyBadge';
import { formatFiat, formatUsdMicros, formatUtc } from '@/lib/format';
import type { PaidDetails, PublicInvoice, QuoteResult, TokenOption } from '@/lib/types';

export interface PayViewProps {
  invoice: PublicInvoice;
  tokens: TokenOption[];
  pricesAvailable: boolean;
  isPaid: boolean;
  paid: PaidDetails | null;
  selected: string | null;
  loading: boolean;
  error: string | null;
  result: QuoteResult | null;
  now: number;
  acknowledged: boolean;
  wallet: WalletPayState;
  walletConnected: boolean;
  share?: ReactNode;
  onSelect: (mint: string) => void;
  onAcknowledge: (value: boolean) => void;
  onPayWithWallet: () => void;
}

/** The checkout, as pure markup. PayFlow owns the state; this decides what to show. */
export default function PayView(p: PayViewProps) {
  const { invoice, result } = p;
  const quote = result?.quote ?? null;
  const expired = !!quote && p.now >= Date.parse(quote.expiresAt);
  const showPay = !!quote && !result?.blocked && (!expired || !!p.wallet.signature);
  const needsAck =
    !!result && !result.blocked && (result.safety.level === 'red' || result.liquidity.level === 'red');
  const checking = p.tokens.find((t) => t.mint === p.selected)?.symbol ?? 'the token';
  const lockedLine =
    invoice.currency === 'USD'
      ? `Locked ${formatUtc(invoice.lockedAt)}`
      : `${formatUsdMicros(invoice.usdMicros)} locked ${formatUtc(invoice.lockedAt)}`;

  return (
    <div className="page-quiet">
      <header className="wrap page-head">
        <p className="eyebrow">Invoice · {invoice.id}</p>
        <h1 className="page-title">{invoice.freelancerName}</h1>
        <p className="page-sub">{invoice.description}</p>
        <div className="pay-amount">
          <p className="k">{p.isPaid ? 'Amount paid' : 'Amount due'}</p>
          <p className="amount amount-xl">{formatFiat(invoice.fiatAmount, invoice.currency)}</p>
          <p className="d">{lockedLine}</p>
        </div>
      </header>

      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main">
            {p.share}
            {p.isPaid ? (
              <PaidState paid={p.paid} invoice={invoice} />
            ) : (
              <section className="card pay-card">
                <div className="card-head">
                  <h2 className="card-title">Pay with</h2>
                  {invoice.autoConvert && <span className="badge">Settles in USDC</span>}
                </div>

                {!p.pricesAvailable && (
                  <p className="notice">
                    Live prices from CoinGecko are unavailable right now. Pick a token and Tender will try again.
                  </p>
                )}

                <TokenPicker tokens={p.tokens} selected={p.selected} disabled={p.loading} onSelect={p.onSelect} />

                {p.loading && (
                  <p className="loading">
                    <span className="spinner" />
                    Checking {checking} and locking a price
                  </p>
                )}

                {p.error && <p className="notice">{p.error}</p>}

                {result && (
                  <div className="result" key={quote?.id ?? result.token.mint}>
                    <TokenSafetyBadge report={result.safety} symbol={result.token.symbol} />
                    <LiquidityWarning report={result.liquidity} />

                    {result.blocked && <p className="notice notice-strong">{result.blocked}</p>}

                    {quote && !result.blocked && !expired && (
                      <RateLockBanner invoice={invoice} quote={quote} now={p.now} />
                    )}
                    {quote && !result.blocked && expired && !p.wallet.signature && (
                      <div className="expired">
                        <span>The 5-minute price lock ended.</span>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => p.onSelect(quote.mint)}>
                          Get a new price
                        </button>
                      </div>
                    )}

                    {showPay && quote && (
                      <>
                        {needsAck && (
                          <label className="ack">
                            <input
                              type="checkbox"
                              checked={p.acknowledged}
                              onChange={(e) => p.onAcknowledge(e.target.checked)}
                            />
                            <span>I have read the warnings above and still want to pay with {quote.symbol}.</span>
                          </label>
                        )}
                        {(!needsAck || p.acknowledged) && (
                          <PaymentQR
                            quote={quote}
                            walletConnected={p.walletConnected}
                            wallet={p.wallet}
                            onPayWithWallet={p.onPayWithWallet}
                          />
                        )}
                      </>
                    )}
                  </div>
                )}

                <div className="card-foot">
                  <CoinGeckoCredit />
                </div>
              </section>
            )}
          </div>

          <aside className="app-aside">
            <InvoiceDetails invoice={invoice} isPaid={p.isPaid} />
          </aside>
        </div>
      </div>
    </div>
  );
}
