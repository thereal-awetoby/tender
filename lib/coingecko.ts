import { toPlainDecimal } from "./money";

const DEFAULT_BASE = "https://pro-api.coingecko.com/api/v3";

function base(): string {
  return (process.env.COINGECKO_API_BASE || DEFAULT_BASE).replace(/\/$/, "");
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { accept: "application/json" };
  const key = process.env.COINGECKO_API_KEY;
  if (key) {
    // Analyst/Pro uses the pro host; demo uses the public host.
    if (base().includes("pro-api")) h["x-cg-pro-api-key"] = key;
    else h["x-cg-demo-api-key"] = key;
  }
  return h;
}

async function cgFetch<T>(path: string, revalidateSeconds = 30): Promise<T> {
  const url = `${base()}${path}`;
  const res = await fetch(url, {
    headers: headers(),
    next: { revalidate: revalidateSeconds },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`CoinGecko ${res.status} ${path}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

// ---------- FX rates ----------

export type FxCurrency = "USD" | "NGN" | "EUR" | "GBP";

interface ExchangeRatesResponse {
  rates: Record<string, { name: string; unit: string; value: number; type: string }>;
}

/**
 * Returns fiat units per 1 USD for the given currency.
 * Uses CoinGecko /exchange_rates (BTC-relative) and derives the cross rate.
 */
export async function getFiatPerUsd(currency: FxCurrency): Promise<string> {
  if (currency === "USD") return "1";
  const data = await cgFetch<ExchangeRatesResponse>("/exchange_rates", 60);
  const usd = data.rates["usd"];
  const target = data.rates[currency.toLowerCase()];
  if (!usd || !target) {
    throw new Error(`CoinGecko exchange_rates missing ${currency} or USD`);
  }
  // fiat per USD = (BTC in fiat) / (BTC in USD)
  const fiatPerUsd = target.value / usd.value;
  if (!Number.isFinite(fiatPerUsd) || fiatPerUsd <= 0) {
    throw new Error(`Invalid FX rate for ${currency}`);
  }
  // Return a high-precision plain decimal string (not scientific notation).
  // Use enough sig figs for a reliable lock.
  return toPlainDecimal(Number(fiatPerUsd.toPrecision(12)));
}

// ---------- Token price ----------

interface OnchainSimplePriceResponse {
  data?: {
    attributes?: {
      token_prices?: Record<string, string | number | null>;
    };
  };
}

interface SimpleTokenPriceResponse {
  [contractAddress: string]: { usd?: number };
}

/**
 * Get the USD price for a Solana token mint. Returns a plain decimal string or null.
 */
export async function getTokenPriceUsd(mint: string): Promise<string | null> {
  // Try on-chain simple price first (best for arbitrary Solana tokens).
  try {
    const data = await cgFetch<OnchainSimplePriceResponse>(
      `/onchain/simple/networks/solana/token_price/${encodeURIComponent(mint)}`,
      30,
    );
    const prices = data?.data?.attributes?.token_prices ?? {};
    // key may be lowercased
    const raw = prices[mint] ?? prices[mint.toLowerCase()];
    if (raw !== undefined && raw !== null && raw !== "") {
      const n = typeof raw === "number" ? raw : Number(raw);
      if (Number.isFinite(n) && n > 0) return toPlainDecimal(raw);
    }
  } catch {
    // fall through to classic endpoint
  }

  // Fallback: classic simple token price.
  try {
    const data = await cgFetch<SimpleTokenPriceResponse>(
      `/simple/token_price/solana?contract_addresses=${encodeURIComponent(mint)}&vs_currencies=usd`,
      30,
    );
    const entry = data[mint] ?? data[mint.toLowerCase()];
    if (entry?.usd && Number.isFinite(entry.usd) && entry.usd > 0) {
      return toPlainDecimal(entry.usd);
    }
  } catch {
    // ignore
  }

  return null;
}

// ---------- Token market / liquidity data ----------

export interface TokenMarketData {
  priceUsd: string | null;
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  imageUrl: string | null;
  totalReserveUsd: number | null;
  volumeH24Usd: number | null;
  fdvUsd: number | null;
}

interface OnchainTokenResponse {
  data?: {
    attributes?: {
      address?: string;
      name?: string;
      symbol?: string;
      decimals?: number;
      image_url?: string;
      price_usd?: string | null;
      fdv_usd?: string | null;
      total_reserve_in_usd?: string | null;
      volume_usd?: { h24?: string | null } | null;
      market_cap_usd?: string | null;
    };
  };
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function getTokenMarketData(mint: string): Promise<TokenMarketData | null> {
  try {
    const data = await cgFetch<OnchainTokenResponse>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}`,
      30,
    );
    const a = data?.data?.attributes;
    if (!a) return null;
    const priceNum = numOrNull(a.price_usd);
    return {
      priceUsd: priceNum && priceNum > 0 ? toPlainDecimal(a.price_usd as string) : null,
      name: a.name ?? null,
      symbol: a.symbol ?? null,
      decimals: typeof a.decimals === "number" ? a.decimals : null,
      imageUrl: a.image_url ?? null,
      totalReserveUsd: numOrNull(a.total_reserve_in_usd),
      volumeH24Usd: numOrNull(a.volume_usd?.h24),
      fdvUsd: numOrNull(a.fdv_usd),
    };
  } catch {
    return null;
  }
}

// ---------- Token safety / GT score ----------

export interface TokenSafetyData {
  gtScore: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isHoneypot: boolean | null;
  holderCount: number | null;
  top10HolderPct: number | null;
  imageUrl: string | null;
  name: string | null;
  symbol: string | null;
}

interface OnchainTokenInfoResponse {
  data?: {
    attributes?: {
      name?: string;
      symbol?: string;
      image_url?: string;
      gt_score?: number | null;
      mint_authority?: string | null;
      freeze_authority?: string | null;
      is_honeypot?: boolean | string | null;
      holders?: {
        count?: number | null;
        distribution_percentage?: {
          top_10?: string | number | null;
          [k: string]: unknown;
        } | null;
      } | null;
    };
  };
}

function boolOrNull(v: unknown): boolean | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "boolean") return v;
  if (typeof v === "string") {
    const s = v.toLowerCase();
    if (s === "true" || s === "yes" || s === "1") return true;
    if (s === "false" || s === "no" || s === "0") return false;
  }
  return null;
}

export async function getTokenSafetyData(mint: string): Promise<TokenSafetyData | null> {
  try {
    const data = await cgFetch<OnchainTokenInfoResponse>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/info`,
      60,
    );
    const a = data?.data?.attributes;
    if (!a) return null;
    const dist = a.holders?.distribution_percentage;
    const top10 = dist?.top_10;
    return {
      gtScore: typeof a.gt_score === "number" ? a.gt_score : null,
      mintAuthority: a.mint_authority ?? null,
      freezeAuthority: a.freeze_authority ?? null,
      isHoneypot: boolOrNull(a.is_honeypot),
      holderCount: typeof a.holders?.count === "number" ? a.holders.count : null,
      top10HolderPct: numOrNull(top10),
      imageUrl: a.image_url ?? null,
      name: a.name ?? null,
      symbol: a.symbol ?? null,
    };
  } catch {
    return null;
  }
}
