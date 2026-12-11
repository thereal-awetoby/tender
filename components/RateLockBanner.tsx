import { QUOTE_TTL_SECONDS } from '@/lib/config';
import { formatCountdown, formatTokenDisplay, formatUsdMicros, formatUtc } from '@/lib/format';
import type { PublicInvoice, PublicQuote } from '@/lib/types';

/**
 * Both locks together: the token amount held for 5 minutes, on top of the invoice value
 * that was locked for good when the invoice was created.
 */
export default function RateLockBanner({
  invoice,
  quote,
  now,
}: {
  invoice: PublicInvoice;
  quote: PublicQuote;
  now: number;
}) {
  const remaining = Math.max(0, Date.parse(quote.expiresAt) - now);
  const pct = Math.min(100, (remaining / (QUOTE_TTL_SECONDS * 1000)) * 100);
  const converts = quote.autoConvert && quote.receiveMint !== quote.mint;

  return (
    <div className="lock">
      <div className="lock-top">
        <div>
          <p className="k">You pay</p>
          <div className="lock-amount">
            <span className="amount amount-md">{formatTokenDisplay(quote.amountRaw, quote.decimals, quote.symbol)}</span>
            <span className="sym">{quote.symbol}</span>
          </div>
        </div>
        <div className="lock-time">
          <p className="k">Held for</p>
          <p className="t">{formatCountdown(remaining)}</p>
        </div>
      </div>
      <div className="progress">
        <span style={{ width: `${pct}%` }} />
      </div>
      <p>
        Invoice value locked at {formatUsdMicros(invoice.usdMicros)} on {formatUtc(invoice.lockedAt)}. This{' '}
        {quote.symbol} amount is held for 5 minutes.
      </p>
      {converts && (
        <p>
          {invoice.freelancerName} receives {formatTokenDisplay(quote.receiveRaw, quote.receiveDecimals, 'USDC')} USDC.
          Anything left over from the swap stays in your wallet as USDC.
        </p>
      )}
    </div>
  );
}
