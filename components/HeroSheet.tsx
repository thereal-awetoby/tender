import TokenAvatar from './TokenAvatar';
import { SOL_MINT } from '@/lib/config';
import { formatTokenAmount } from '@/lib/format';
import { tokenAmountForUsd } from '@/lib/rate-lock';
import type { TokenOption } from '@/lib/types';

const INVOICE_USD_MICROS = BigInt(250_000_000);

/**
 * The landing page's picture of the product: an invoice as the client sees it.
 * The SOL amount uses the live CoinGecko price when there is one.
 */
export default function HeroSheet({ tokens }: { tokens: TokenOption[] }) {
  const sol = tokens.find((t) => t.mint === SOL_MINT);
  const solAmount = formatTokenAmount(tokenAmountForUsd(INVOICE_USD_MICROS, sol?.priceUsd ?? '142.5', 9), 9);

  return (
    <div className="sheet hero-sheet" aria-hidden="true">
      <div className="sheet-top">
        <span className="sheet-k">Invoice · 7HK2QXV9MP</span>
        <span className="status status-due">Due</span>
      </div>
      <div className="preview-head">
        <p className="sheet-from">Ada Okafor Studio</p>
        <p className="muted small">Brand identity, final files</p>
      </div>
      <p className="amount amount-lg">$250.00</p>
      <div className="tokens">
        {tokens.slice(0, 4).map((t, i) => (
          <div key={t.mint} className={`token${i === 0 ? ' on' : ''}`}>
            <TokenAvatar symbol={t.symbol} image={t.image} />
            <span className="sym">{t.symbol}</span>
          </div>
        ))}
      </div>
      <div className="lock">
        <div className="lock-top">
          <div>
            <p className="k">You pay</p>
            <div className="lock-amount">
              <span className="amount amount-md">{solAmount}</span>
              <span className="sym">SOL</span>
            </div>
          </div>
          <div className="lock-time">
            <p className="k">Held for</p>
            <p className="t">04:52</p>
          </div>
        </div>
        <div className="progress">
          <span style={{ width: '97%' }} />
        </div>
        <p>Invoice value locked at $250.00 when it was created.</p>
      </div>
      <span className="btn btn-primary btn-lg btn-block">Open in wallet app</span>
    </div>
  );
}
