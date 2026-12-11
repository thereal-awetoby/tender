import Link from 'next/link';
import TokenAvatar from './TokenAvatar';
import { formatChange, formatPrice } from '@/lib/format';
import type { TokenOption } from '@/lib/types';

/** The listed tokens' prices and 24h change, each opening its token page. */
export default function TokenPrices({ tokens }: { tokens: TokenOption[] }) {
  const live = tokens.filter((t) => t.priceUsd);
  if (live.length === 0) return null;
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Token prices</h2>
        <span className="count">24h</span>
      </div>
      <ul className="price-list">
        {live.map((t) => (
          <li key={t.mint}>
            <Link href={`/tokens/${t.mint}`} className="price-row">
              <TokenAvatar symbol={t.symbol} image={t.image} size="sm" />
              <span className="sym">{t.symbol}</span>
              <span className="price">{formatPrice(t.priceUsd)}</span>
              <span className="chg">{t.change24h != null ? formatChange(t.change24h) : ''}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
