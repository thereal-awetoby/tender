import 'server-only';
import { CURATED_TOKENS, FIAT_CURRENCIES, type FiatCurrency } from './config';
import { dailyPoints, type RatePoint } from './rates';
import type { FiatRates, SearchToken, TokenOption, TokenPool, TokenSafetyData } from './types';

// Pro/Analyst plan by default (the hackathon key). COINGECKO_API_BASE=https://api.coingecko.com/api/v3
// switches to the free Demo plan. The key never leaves the server.
const BASE = (process.env.COINGECKO_API_BASE || 'https://pro-api.coingecko.com/api/v3').replace(/\/+$/, '');
const KEY_HEADER = BASE.includes('pro-api.') ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key';

export class CoinGeckoError extends Error {}

const cache = new Map<string, { at: number; value: unknown }>();

async function cg<T>(path: string, ttlMs: number): Promise<{ value: T; at: number } | null> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < ttlMs) return { value: hit.value as T, at: hit.at };

  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CoinGeckoError('COINGECKO_API_KEY is not set');

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { accept: 'application/json', [KEY_HEADER]: key },
      cache: 'no-store',
    });
  } catch {
    throw new CoinGeckoError('CoinGecko is unreachable');
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new CoinGeckoError(`CoinGecko returned ${res.status} for ${path.split('?')[0]}`);

  const value = (await res.json()) as T;
  const at = Date.now();
  cache.set(path, { at, value });
  return { value, at };
}

function num(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** A CoinGecko logo URL, or null for none. CoinGecko answers "missing.png" (or a placeholder URL) for tokens without a logo. */
function imageUrl(v: unknown): string | null {
  return typeof v === 'string' && /^https:\/\//.test(v) && !/missing/i.test(v) ? v : null;
}

// ---------- Fiat rates ----------

export async function getFiatRates(): Promise<FiatRates> {
  const res = await cg<{ rates: Record<string, { value: number }> }>('/exchange_rates', 60_000);
  const usd = res?.value.rates?.usd?.value;
  if (!res || !usd) throw new CoinGeckoError('No USD rate from CoinGecko');

  const perUsd = { USD: '1' } as Record<FiatCurrency, string>;
  for (const c of FIAT_CURRENCIES) {
    if (c === 'USD') continue;
    const v = res.value.rates[c.toLowerCase()]?.value;
    if (!v) throw new CoinGeckoError(`No ${c} rate from CoinGecko`);
    perUsd[c] = (v / usd).toFixed(8);
  }
  return { perUsd, fetchedAt: new Date(res.at).toISOString() };
}

/**
 * Daily price of USDC in a fiat currency over the last `days` days, oldest first. USDC tracks
 * the US dollar, so this is the dollar rate as CoinGecko's markets price it.
 */
export async function getUsdcHistory(currency: FiatCurrency, days = 30): Promise<RatePoint[]> {
  const res = await cg<{ prices: [number, number][] | null }>(
    `/coins/usd-coin/market_chart?vs_currency=${currency.toLowerCase()}&days=${days}&interval=daily`,
    30 * 60_000,
  );
  return dailyPoints(res?.value.prices ?? []);
}

// ---------- Token market data ----------

interface CgTokenAttributes {
  address: string;
  coingecko_coin_id?: string | null;
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  image_url: string | null;
  price_usd: string | null;
  total_reserve_in_usd: string | null;
  volume_usd: { h24: string | null } | null;
}

export interface TokenMarket {
  mint: string;
  coingeckoId: string | null;
  name: string | null;
  symbol: string | null;
  image: string | null;
  priceUsd: string | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
}

function toMarket(a: CgTokenAttributes): TokenMarket {
  const price = a.price_usd != null && Number(a.price_usd) > 0 ? String(a.price_usd) : null;
  return {
    mint: a.address,
    coingeckoId: a.coingecko_coin_id ?? null,
    name: a.name,
    symbol: a.symbol,
    image: imageUrl(a.image_url),
    priceUsd: price,
    reserveUsd: num(a.total_reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
  };
}

/** Price, liquidity and volume for one Solana token. Null if CoinGecko doesn't track it. */
export async function getTokenMarket(mint: string): Promise<TokenMarket | null> {
  const res = await cg<{ data: { attributes: CgTokenAttributes } }>(
    `/onchain/networks/solana/tokens/${mint}`,
    30_000,
  );
  return res ? toMarket(res.value.data.attributes) : null;
}

/** Price, logo and liquidity for up to 30 Solana tokens in one call, keyed by mint. */
export async function getTokenMarkets(mints: string[], ttlMs = 30_000): Promise<Map<string, TokenMarket>> {
  const out = new Map<string, TokenMarket>();
  if (mints.length === 0) return out;
  const res = await cg<{ data: { attributes: CgTokenAttributes }[] }>(
    `/onchain/networks/solana/tokens/multi/${mints.slice(0, 30).join(',')}`,
    ttlMs,
  );
  for (const d of res?.value.data ?? []) out.set(d.attributes.address, toMarket(d.attributes));
  return out;
}

/** Live prices, 24h change and logos for the tokens on the landing ticker and payment page. */
export async function getCuratedTokens(): Promise<TokenOption[]> {
  const byMint = await getTokenMarkets(CURATED_TOKENS.map((t) => t.mint), 60_000);

  // 24h change comes from CoinGecko's aggregated price for each listed coin. Optional extra.
  const ids = Array.from(new Set(CURATED_TOKENS.map((t) => byMint.get(t.mint)?.coingeckoId).filter(Boolean)));
  let changes: Record<string, { usd_24h_change?: number | null }> = {};
  if (ids.length > 0) {
    try {
      const r = await cg<Record<string, { usd_24h_change?: number | null }>>(
        `/simple/price?ids=${ids.join(',')}&vs_currencies=usd&include_24hr_change=true`,
        60_000,
      );
      changes = r?.value ?? {};
    } catch {
      changes = {};
    }
  }

  return CURATED_TOKENS.map((t) => {
    const m = byMint.get(t.mint);
    const id = m?.coingeckoId;
    return {
      mint: t.mint,
      symbol: t.symbol,
      name: m?.name ?? null,
      image: m?.image ?? null,
      priceUsd: m?.priceUsd ?? null,
      change24h: id ? num(changes[id]?.usd_24h_change) : null,
    };
  });
}

// ---------- Pools and price history ----------

interface CgPool {
  attributes: {
    address: string;
    name: string | null;
    base_token_price_usd: string | null;
    quote_token_price_usd: string | null;
    reserve_in_usd: string | null;
    price_change_percentage?: { h24?: string | null } | null;
    volume_usd?: { h24?: string | null } | null;
  };
  relationships?: {
    base_token?: { data?: { id: string } | null };
    dex?: { data?: { id: string } | null };
  };
}

/** The pools a token trades in, deepest first, with its price in each. */
export async function getTokenPools(mint: string): Promise<TokenPool[]> {
  const res = await cg<{ data: CgPool[] | null; included?: CgIncluded[] | null }>(
    `/onchain/networks/solana/tokens/${mint}/pools?include=dex&page=1`,
    5 * 60_000,
  );
  if (!res) return [];
  const dexes = new Map(
    (res.value.included ?? []).filter((i) => i.type === 'dex').map((i) => [i.id, i.attributes.name ?? null]),
  );
  const pools: TokenPool[] = [];
  for (const p of res.value.data ?? []) {
    const a = p.attributes;
    if (!a?.address) continue;
    const isBase = p.relationships?.base_token?.data?.id === `solana_${mint}`;
    const price = isBase ? a.base_token_price_usd : a.quote_token_price_usd;
    const dexId = p.relationships?.dex?.data?.id;
    pools.push({
      address: a.address,
      name: a.name ?? 'Pool',
      dex: (dexId && dexes.get(dexId)) || null,
      reserveUsd: num(a.reserve_in_usd),
      volume24hUsd: num(a.volume_usd?.h24),
      priceUsd: price != null && Number(price) > 0 ? String(price) : null,
      // GeckoTerminal reports the change of the pool's base token.
      change24h: isBase ? num(a.price_change_percentage?.h24) : null,
    });
  }
  return pools.sort((x, y) => (y.reserveUsd ?? 0) - (x.reserveUsd ?? 0));
}

/** Daily closing price in US dollars of `mint` in one pool, oldest first. */
export async function getTokenPriceHistory(pool: string, mint: string, days = 30): Promise<RatePoint[]> {
  const res = await cg<{ data: { attributes: { ohlcv_list: number[][] | null } } | null }>(
    `/onchain/networks/solana/pools/${pool}/ohlcv/day?aggregate=1&limit=${days}&currency=usd&token=${mint}`,
    15 * 60_000,
  );
  // Rows are [time in seconds, open, high, low, close, volume], newest first.
  const rows = (res?.value.data?.attributes?.ohlcv_list ?? []).map((r) => [Number(r[0]) * 1000, Number(r[4])]);
  return dailyPoints(rows);
}

// ---------- Token safety ----------

interface CgTokenInfo {
  gt_score: number | null;
  gt_verified?: boolean | null;
  mint_authority: string | null;
  freeze_authority: string | null;
  is_honeypot: boolean | string | null;
  holders?: {
    count: number | null;
    distribution_percentage?: Record<string, string | number | null> | null;
  } | null;
}

function authority(v: string | null): 'yes' | 'no' | null {
  return v === 'yes' ? 'yes' : v === 'no' ? 'no' : null;
}

/** GT Score, mint/freeze authority, honeypot flag and holder spread. Null if not tracked. */
export async function getTokenSafety(mint: string): Promise<TokenSafetyData | null> {
  const res = await cg<{ data: { attributes: CgTokenInfo } }>(
    `/onchain/networks/solana/tokens/${mint}/info`,
    5 * 60_000,
  );
  if (!res) return null;
  const a = res.value.data.attributes;
  return {
    gtScore: num(a.gt_score),
    gtVerified: a.gt_verified === true,
    mintAuthority: authority(a.mint_authority),
    freezeAuthority: authority(a.freeze_authority),
    honeypot: a.is_honeypot === true ? true : a.is_honeypot === false ? false : null,
    holdersCount: num(a.holders?.count),
    top10Pct: num(a.holders?.distribution_percentage?.top_10),
  };
}

// ---------- Wallet balances ----------

interface CgWalletBalance {
  address: string | null;
  token_type: string | null;
  decimals: number | null;
  balance_raw: string | null;
}

export interface WalletTokenBalance {
  mint: string;
  amountRaw: bigint;
  decimals: number;
}

/**
 * SPL tokens a Solana wallet holds worth at least a cent, largest first, from CoinGecko's
 * wallet balances. Null when CoinGecko has nothing for the address.
 */
export async function getWalletTokenBalances(owner: string): Promise<WalletTokenBalance[] | null> {
  const res = await cg<{ data: { attributes: { balances: CgWalletBalance[] | null } } }>(
    `/onchain/wallets/${owner}/balances?networks=solana&token_type=non_native&value_usd_min=0.01&per_page=50`,
    15_000,
  );
  if (!res) return null;
  const out: WalletTokenBalance[] = [];
  for (const b of res.value.data?.attributes?.balances ?? []) {
    if (!b.address || b.decimals == null || !b.balance_raw || !/^\d+$/.test(b.balance_raw)) continue;
    const amountRaw = BigInt(b.balance_raw);
    if (amountRaw > BigInt(0)) out.push({ mint: b.address, amountRaw, decimals: b.decimals });
  }
  return out;
}

// ---------- Token search ----------

interface CgSearchPool {
  attributes: {
    base_token_price_usd: string | null;
    quote_token_price_usd: string | null;
    reserve_in_usd: string | null;
  };
  relationships?: {
    base_token?: { data?: { id: string } | null };
    quote_token?: { data?: { id: string } | null };
  };
}

interface CgIncluded {
  id: string;
  type: string;
  attributes: { address?: string; name?: string | null; symbol?: string | null; image_url?: string | null };
}

/**
 * Solana tokens matching a name, ticker or mint address, from CoinGecko's on-chain pool search.
 * Each token is ranked by the liquidity of the pools it trades in; exact ticker matches come first.
 */
export async function searchTokens(query: string): Promise<SearchToken[]> {
  const res = await cg<{ data: CgSearchPool[] | null; included?: CgIncluded[] | null }>(
    `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token,quote_token`,
    60_000,
  );
  if (!res) return [];
  const tokens = new Map(
    (res.value.included ?? []).filter((t) => t.type === 'token').map((t) => [t.id, t.attributes]),
  );
  const q = query.toLowerCase();

  const found = new Map<string, SearchToken & { topReserve: number }>();
  for (const pool of res.value.data ?? []) {
    const reserve = num(pool.attributes.reserve_in_usd) ?? 0;
    const sides = [
      { id: pool.relationships?.base_token?.data?.id, price: pool.attributes.base_token_price_usd },
      { id: pool.relationships?.quote_token?.data?.id, price: pool.attributes.quote_token_price_usd },
    ];
    for (const side of sides) {
      const t = side.id ? tokens.get(side.id) : undefined;
      const mint = t?.address;
      if (!t || !mint || !side.price || !(Number(side.price) > 0)) continue;
      // Pools pair two tokens; only the one the query is about counts.
      const matches =
        mint === query || (t.symbol ?? '').toLowerCase().includes(q) || (t.name ?? '').toLowerCase().includes(q);
      if (!matches) continue;
      const prev = found.get(mint);
      if (!prev) {
        found.set(mint, {
          mint,
          symbol: CURATED_TOKENS.find((c) => c.mint === mint)?.symbol ?? t.symbol ?? 'TOKEN',
          name: t.name ?? null,
          image: imageUrl(t.image_url),
          priceUsd: String(side.price),
          liquidityUsd: reserve,
          topReserve: reserve,
        });
      } else {
        prev.liquidityUsd += reserve;
        // Price from the deepest pool.
        if (reserve > prev.topReserve) {
          prev.topReserve = reserve;
          prev.priceUsd = String(side.price);
        }
      }
    }
  }

  const exact = (t: SearchToken) => t.mint === query || t.symbol.toLowerCase() === q;
  return Array.from(found.values())
    .sort((a, b) => Number(exact(b)) - Number(exact(a)) || b.liquidityUsd - a.liquidityUsd)
    .slice(0, 8)
    .map((t) => ({
      mint: t.mint,
      symbol: t.symbol,
      name: t.name,
      image: t.image,
      priceUsd: t.priceUsd,
      liquidityUsd: t.liquidityUsd,
    }));
}
