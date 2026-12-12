import type { ReactNode } from 'react';
import { OpenInApp } from './AppLinks';
import CoinGeckoCredit from './CoinGeckoCredit';
import HowToPay from './HowToPay';
import InvoiceDetails from './InvoiceDetails';
import LiquidityWarning from './LiquidityWarning';
import PaidState from './PaidState';
import PaymentQR, { type WalletPayState } from './PaymentQR';
import RateLockBanner from './RateLockBanner';
import TokenPicker from './TokenPicker';
import TokenSafetyBadge from './TokenSafetyBadge';
import WalletTokens, { type HoldingsState } from './WalletTokens';
import { isOverdue } from '@/lib/accounting';
import { APK_URL } from '@/lib/config';
import { formatDate, formatFiat, formatUsdMicros, formatUtc } from '@/lib/format';
import type { PaidDetails, PublicInvoice, QuoteResult, TokenOption } from '@/lib/types';

export interface PayViewProps {
  invoice: PublicInvoice;
  tokens: TokenOption[];
  pricesAvailable: boolean;
  isPaid: boolean;
  /** The freelancer cancelled the invoice. */
  cancelled?: boolean;
  paid: PaidDetails | null;
  selected: string | null;
  loading: boolean;
  error: string | null;
  result: QuoteResult | null;
  now: number;
  acknowledged: boolean;
  wallet: WalletPayState;
  walletConnected: boolean;
  /** The connected wallet is the one this invoice pays. */
  ownWallet?: boolean;
  /** A wallet is installed in this browser, so the payer can connect before picking a token. */
  canConnect?: boolean;
  holdings?: HoldingsState;
  share?: ReactNode;
  onSelect: (mint: string) => void;
  onAcknowledge: (value: boolean) => void;
  onPayWithWallet: () => void;
  onConnect?: () => void;
}

/** The checkout, as pure markup. PayFlow owns the state; this decides what to show. */
export default function PayView(p: PayViewProps) {
  const { invoice, result } = p;
  const quote = result?.quote ?? null;
  const expired = !!quote && p.now >= Date.parse(quote.expiresAt);
  const showPay = !!quote && !result?.blocked && (!expired || !!p.wallet.signature);
  const needsAck =
    !!result && !result.blocked && (result.safety.level === 'red' || result.liquidity.level === 'red');
  const holdings = p.holdings?.status === 'ready' ? p.holdings.data.holdings : [];
  const checking =
    p.tokens.find((t) => t.mint === p.selected)?.symbol ??
    holdings.find((h) => h.mint === p.selected)?.symbol ??
    'the token';
  const status = p.isPaid ? 'paid' : p.cancelled ? 'cancelled' : 'pending';
  const overdue = isOverdue({ status, dueDate: invoice.dueDate }, new Date(p.now));
  let amountLabel = 'Amount due';
  if (p.isPaid) amountLabel = 'Amount paid';
  else if (p.cancelled) amountLabel = 'Cancelled';
  else if (invoice.dueDate) amountLabel = `${overdue ? 'Was due' : 'Due by'} ${formatDate(invoice.dueDate)}`;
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
        <div className={p.cancelled ? 'pay-amount is-cancelled' : 'pay-amount'}>
          <p className="k">{amountLabel}</p>
          <p className="amount amount-xl">{formatFiat(invoice.fiatAmount, invoice.currency)}</p>
          <p className="d">{lockedLine}</p>
        </div>
      </header>

      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main">
            {p.share}
            {APK_URL && !p.share && !p.isPaid && !p.cancelled ? <OpenInApp invoiceId={invoice.id} /> : null}
            {p.isPaid ? (
              <PaidState paid={p.paid} invoice={invoice} />
            ) : p.cancelled ? (
              <section className="card">
                <div className="card-head">
                  <h2 className="card-title">This invoice was cancelled</h2>
                </div>
                <p className="muted">
                  {invoice.freelancerName} cancelled it, so it can no longer be paid. If you still owe them, ask for
                  a new link.
                </p>
              </section>
            ) : (
              <section className="card pay-card">
                <div className="card-head">
                  <h2 className="card-title">Pay with</h2>
                  {invoice.autoConvert && <span className="count">Settles in USDC</span>}
                </div>

                {!p.pricesAvailable && (
                  <p className="notice">
                    Live prices from CoinGecko are unavailable right now. Pick a token and Tender will try again.
                  </p>
                )}

                <WalletTokens
                  state={p.holdings ?? { status: 'idle' }}
                  connected={p.walletConnected}
                  ownWallet={!!p.ownWallet}
                  canConnect={!!p.canConnect}
                  selected={p.selected}
                  disabled={p.loading}
                  onSelect={p.onSelect}
                  onConnect={() => p.onConnect?.()}
                />

                <TokenPicker
                  tokens={p.tokens}
                  selected={p.selected}
                  disabled={p.loading}
                  label={holdings.length > 0 ? 'Popular tokens' : undefined}
                  listedElsewhere={holdings.map((h) => h.mint)}
                  collapsed={holdings.some((h) => h.enough)}
                  onSelect={p.onSelect}
                />

                {p.loading && (
                  <p className="loading">
                    <span className="spinner" />
                    Checking {checking} and locking a price
                  </p>
                )}

                {p.error && <p className="notice">{p.error}</p>}

                {result && (
                  <div className="result" key={quote?.id ?? result.token.mint}>
                    <TokenSafetyBadge report={result.safety} symbol={result.token.symbol} mint={result.token.mint} />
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
            <InvoiceDetails invoice={invoice} status={status} overdue={overdue} />
            {status === 'pending' && !p.ownWallet && <HowToPay />}
          </aside>
        </div>
      </div>
    </div>
  );
}
