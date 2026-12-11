import 'server-only';
import { getTokenMarkets } from './coingecko';
import { CURATED_TOKENS } from './config';
import { listPaidInvoiceValues, listPaidQuoteTokens } from './db';
import type { PaidStats } from './types';

const TTL = 5 * 60_000;
let cache: { at: number; value: PaidStats | null } | null = null;

/** How many invoices were paid through Tender, their dollar total, and the tokens used, most used first. */
export async function getPaidStats(): Promise<PaidStats | null> {
  if (cache && Date.now() - cache.at < TTL) return cache.value;
  const [quotes, values] = await Promise.all([listPaidQuoteTokens(), listPaidInvoiceValues()]);
  if (values.length === 0) {
    cache = { at: Date.now(), value: null };
    return null;
  }

  const counts = new Map<string, { symbol: string; count: number }>();
  for (const q of quotes) {
    const c = counts.get(q.mint) ?? { symbol: q.symbol, count: 0 };
    c.count += 1;
    counts.set(q.mint, c);
  }
  const ranked = Array.from(counts.entries())
    .sort((a, b) => b[1].count - a[1].count || a[1].symbol.localeCompare(b[1].symbol))
    .slice(0, 24);
  const markets = await getTokenMarkets(ranked.map(([mint]) => mint)).catch(() => null);

  const value: PaidStats = {
    invoices: values.length,
    usdMicros: values.reduce((sum, v) => sum + BigInt(v), BigInt(0)).toString(),
    tokens: ranked.map(([mint, c]) => ({
      mint,
      symbol: CURATED_TOKENS.find((t) => t.mint === mint)?.symbol ?? c.symbol,
      image: markets?.get(mint)?.image ?? null,
      count: c.count,
    })),
  };
  cache = { at: Date.now(), value };
  return value;
}
