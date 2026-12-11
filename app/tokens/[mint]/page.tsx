import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import CoinGeckoCredit from '@/components/CoinGeckoCredit';
import CopyButton from '@/components/CopyButton';
import PriceHistory from '@/components/PriceHistory';
import TokenAvatar from '@/components/TokenAvatar';
import TokenSafetyBadge from '@/components/TokenSafetyBadge';
import { ArrowIcon, ExternalIcon } from '@/components/icons';
import {
  getFiatRates,
  getTokenMarket,
  getTokenPools,
  getTokenPriceHistory,
  getTokenSafety,
} from '@/lib/coingecko';
import { CURATED_TOKENS, FIAT_CURRENCIES, FIAT_NAMES } from '@/lib/config';
import { formatChange, formatCompactUsd, formatPrice, formatSmallMoney, shortAddress } from '@/lib/format';
import type { RatePoint } from '@/lib/rates';
import { assessSafety } from '@/lib/safety';
import { getMintInfo, toPublicKey } from '@/lib/solana';
import type { FiatRates, TokenPool } from '@/lib/types';

export const dynamic = 'force-dynamic';

async function load(mintParam: string) {
  const key = toPublicKey(mintParam);
  if (!key) return null;
  const mint = key.toBase58();
  const [market, safetyData, mintInfo, pools, rates] = await Promise.all([
    getTokenMarket(mint).catch(() => null),
    getTokenSafety(mint).catch(() => null),
    getMintInfo(key).catch(() => null),
    getTokenPools(mint).catch((): TokenPool[] => []),
    getFiatRates().catch((): FiatRates | null => null),
  ]);
  if (!market && !mintInfo) return null;
  const symbol = CURATED_TOKENS.find((t) => t.mint === mint)?.symbol ?? market?.symbol ?? 'TOKEN';
  const top = pools.find((p) => p.priceUsd);
  const history: RatePoint[] = top ? await getTokenPriceHistory(top.address, mint).catch(() => []) : [];
  return { mint, symbol, market, safetyData, mintInfo, pools, rates, top, history };
}

export async function generateMetadata({ params }: { params: { mint: string } }): Promise<Metadata> {
  const key = toPublicKey(params.mint);
  if (!key) return { title: 'Token' };
  const market = await getTokenMarket(key.toBase58()).catch(() => null);
  const symbol = CURATED_TOKENS.find((t) => t.mint === key.toBase58())?.symbol ?? market?.symbol ?? 'Token';
  return { title: `${symbol} price, pools and safety` };
}

export default async function TokenPage({ params }: { params: { mint: string } }) {
  const data = await load(params.mint);
  if (!data) notFound();
  const { mint, symbol, market, safetyData, mintInfo, pools, rates, top, history } = data;

  const price = market?.priceUsd ?? top?.priceUsd ?? null;
  const change = top?.change24h ?? null;
  const safety = assessSafety(mint, symbol, safetyData, mintInfo);

  return (
    <div className="page-quiet">
      <header className="wrap page-head token-head">
        <p className="eyebrow">Token</p>
        <div className="token-title">
          <TokenAvatar symbol={symbol} image={market?.image ?? null} />
          <h1 className="page-title">{symbol}</h1>
          {market?.name && market.name !== symbol && <span className="token-name">{market.name}</span>}
        </div>
        <div className="token-price">
          <span className="amount amount-md">{price ? formatPrice(price) : 'No price'}</span>
          {change != null && <span className="rate-chg">{formatChange(change)} today</span>}
        </div>
        <div className="token-address">
          <span className="wallet-chip" title={mint}>
            <span className="code">{shortAddress(mint)}</span>
          </span>
          <CopyButton text={mint} label="Copy mint address" />
          <a
            className="icon-btn icon-btn-sm"
            href={`https://solscan.io/token/${mint}`}
            target="_blank"
            rel="noreferrer"
            aria-label="View on Solscan"
            data-tip="Solscan"
          >
            <ExternalIcon />
          </a>
        </div>
      </header>

      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main rates-main">
            <PriceHistory points={history} symbol={symbol} />

            <section className="card">
              <div className="card-head">
                <h2 className="card-title">Market</h2>
                <span className="count">CoinGecko on-chain data</span>
              </div>
              <dl className="kv">
                <div>
                  <dt>Liquidity</dt>
                  <dd className="mono">{market?.reserveUsd != null ? formatCompactUsd(market.reserveUsd) : '–'}</dd>
                </div>
                <div>
                  <dt>Volume, 24h</dt>
                  <dd className="mono">{market?.volume24hUsd != null ? formatCompactUsd(market.volume24hUsd) : '–'}</dd>
                </div>
                {safetyData?.holdersCount != null && (
                  <div>
                    <dt>Holders</dt>
                    <dd className="mono">{new Intl.NumberFormat('en-US').format(safetyData.holdersCount)}</dd>
                  </div>
                )}
                {safetyData?.top10Pct != null && (
                  <div>
                    <dt>Held by the top 10</dt>
                    <dd className="mono">{safetyData.top10Pct.toFixed(1)}%</dd>
                  </div>
                )}
              </dl>
            </section>

            {pools.length > 0 && (
              <section className="card">
                <div className="card-head">
                  <h2 className="card-title">Pools</h2>
                  <span className="count">Deepest first</span>
                </div>
                <ul className="pool-list">
                  {pools.slice(0, 5).map((p) => (
                    <li key={p.address} className="pool-row">
                      <span className="pool-name">
                        <span>{p.name}</span>
                        <span className="pool-dex">{p.dex ?? 'DEX'}</span>
                      </span>
                      <span className="pool-num">
                        <span>{p.reserveUsd != null ? formatCompactUsd(p.reserveUsd) : '–'}</span>
                        <span className="pool-dex">
                          {p.volume24hUsd != null ? `${formatCompactUsd(p.volume24hUsd)} in 24h` : ''}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="app-aside">
            <div className="token-safety">
              <TokenSafetyBadge report={safety} symbol={symbol} />
            </div>

            {price && (
              <section className="card">
                <div className="card-head">
                  <h2 className="card-title">1 {symbol} is</h2>
                </div>
                <dl className="kv">
                  {FIAT_CURRENCIES.filter((c) => rates || c === 'USD').map((c) => (
                    <div key={c}>
                      <dt>{FIAT_NAMES[c]}</dt>
                      <dd className="mono">{formatSmallMoney(Number(price) * Number(rates?.perUsd[c] ?? 1), c)}</dd>
                    </div>
                  ))}
                </dl>
                <Link href={`/rates?from=${mint}&amount=1`} className="btn btn-ghost btn-block token-convert">
                  Open in converter
                  <ArrowIcon />
                </Link>
              </section>
            )}
            <CoinGeckoCredit />
          </aside>
        </div>
      </div>
    </div>
  );
}
