import { ImageResponse } from 'next/og';
import { getTokenMarket, getTokenPools } from '@/lib/coingecko';
import { CURATED_TOKENS } from '@/lib/config';
import { formatChange, formatCompactUsd, formatPrice } from '@/lib/format';
import { clip, OG_SIZE, OgCard, ogOptions } from '@/lib/og';

export const runtime = 'nodejs';
export const alt = 'A Solana token on Tender: price, change and liquidity from CoinGecko';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** The preview for a token page: price, today's change and liquidity, credited to CoinGecko. */
export default async function Image({ params }: { params: { mint: string } }) {
  const mint = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(params.mint) ? params.mint : null;
  const [market, pools] = mint
    ? await Promise.all([getTokenMarket(mint).catch(() => null), getTokenPools(mint).catch(() => [])])
    : [null, []];

  const symbol = CURATED_TOKENS.find((t) => t.mint === mint)?.symbol ?? market?.symbol ?? 'Token';
  const change = pools.find((p) => p.priceUsd)?.change24h ?? null;
  const eyebrow = clip(market?.name && market.name !== symbol ? `${symbol} · ${market.name}` : symbol, 48);
  const big = market?.priceUsd ? formatPrice(market.priceUsd) : symbol;
  const sub = [
    change != null ? `${formatChange(change)} today` : null,
    market?.reserveUsd != null ? `${formatCompactUsd(market.reserveUsd)} liquidity` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const footLeft = 'Chart, pools and safety checks';
  const footRight = 'Data by CoinGecko API';
  const options = await ogOptions([eyebrow, big, sub, footLeft, footRight].join(''));

  return new ImageResponse(
    <OgCard eyebrow={eyebrow} big={big} sub={sub || null} footLeft={footLeft} footRight={footRight} />,
    options,
  );
}
