import TokenAvatar from './TokenAvatar';
import { formatPrice } from '@/lib/format';
import type { TokenOption } from '@/lib/types';

function Item({ token }: { token: TokenOption }) {
  const change = token.change24h;
  return (
    <span className="ticker-item">
      <TokenAvatar symbol={token.symbol} image={token.image} size="sm" />
      <span className="sym">{token.symbol}</span>
      <span className="price">{formatPrice(token.priceUsd)}</span>
      {change != null && (
        <span className="chg">
          {change >= 0 ? '+' : '−'}
          {Math.abs(change).toFixed(2)}%
        </span>
      )}
    </span>
  );
}

/** Live CoinGecko prices, scrolling. The list is rendered twice so the loop is seamless. */
export default function Ticker({ tokens }: { tokens: TokenOption[] }) {
  const live = tokens.filter((t) => t.priceUsd);
  if (live.length === 0) return null;
  return (
    <div className="ticker" aria-label="Live token prices">
      <div className="ticker-track">
        {[0, 1].map((copy) => (
          <div key={copy} className="ticker-group" aria-hidden={copy === 1 ? true : undefined}>
            {live.map((t) => (
              <Item key={`${copy}-${t.mint}`} token={t} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
