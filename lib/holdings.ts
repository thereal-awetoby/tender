import 'server-only';
import type { ParsedAccountData, PublicKey } from '@solana/web3.js';
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { CURATED_TOKENS, MOVE_BUFFER_BPS, SLIPPAGE_BPS, SOL_MINT, USDC_MINT } from './config';
import { getTokenMarkets, getWalletTokenBalances, type WalletTokenBalance } from './coingecko';
import { addBps, tokenAmountForUsd, usdValueOf } from './rate-lock';
import { connection } from './solana';
import type { Holding, HoldingsResult, InvoiceRow, WalletAsset } from './types';

/** SOL kept back for the network fee when paying in SOL. */
const SOL_RESERVE = BigInt(1_000_000); // 0.001 SOL
/** A swap also opens temporary token accounts, which need rent for the length of the transaction. */
const SOL_RESERVE_SWAP = BigInt(7_000_000); // 0.007 SOL
/** Below this the wallet can't pay the network fee for any payment. */
const MIN_FEE_LAMPORTS = BigInt(100_000); // 0.0001 SOL
/** Below this, tell the payer to add SOL: a first payment of a token can need ~0.002 SOL of rent. */
const LOW_SOL_LAMPORTS = BigInt(3_000_000); // 0.003 SOL
/** SOL plus this many tokens fit in one CoinGecko call. */
const MAX_TOKENS = 29;
const MAX_SHOWN = 12;

/** What paying `usdMicros` in this token costs, sized the same way as a quote. */
export function amountNeeded(
  usdMicros: bigint,
  autoConvert: boolean,
  mint: string,
  priceUsd: string,
  decimals: number,
): bigint {
  if (mint === USDC_MINT) return usdMicros;
  const base = tokenAmountForUsd(usdMicros, priceUsd, decimals);
  return autoConvert ? addBps(base, SLIPPAGE_BPS + MOVE_BUFFER_BPS) : base;
}

/** SPL balances read from the chain, for when CoinGecko can't list the wallet. */
async function balancesFromChain(owner: PublicKey): Promise<WalletTokenBalance[]> {
  const conn = connection();
  const [legacy, t22] = await Promise.all([
    conn.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID }),
    conn.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID }),
  ]);
  const byMint = new Map<string, WalletTokenBalance>();
  for (const { account } of [...legacy.value, ...t22.value]) {
    const info = (account.data as ParsedAccountData).parsed?.info;
    const mint = info?.mint;
    const amount = info?.tokenAmount?.amount;
    const decimals = info?.tokenAmount?.decimals;
    if (typeof mint !== 'string' || typeof amount !== 'string' || typeof decimals !== 'number') continue;
    const raw = BigInt(amount);
    if (raw <= BigInt(0)) continue;
    const prev = byMint.get(mint)?.amountRaw ?? BigInt(0);
    byMint.set(mint, { mint, decimals, amountRaw: prev + raw });
  }
  // Values are unknown until priced, so listed tokens go first in case the wallet holds many.
  const listed = new Set(CURATED_TOKENS.map((t) => t.mint));
  return Array.from(byMint.values()).sort((a, b) => Number(listed.has(b.mint)) - Number(listed.has(a.mint)));
}

/**
 * The payer's SOL and tokens that have a market price, each marked by whether it covers
 * this invoice. Balances come from CoinGecko's wallet endpoint (the chain if that fails),
 * prices from the same CoinGecko token data the quote uses.
 */
async function readBalances(owner: PublicKey) {
  const [lamportsNumber, spl] = await Promise.all([
    connection().getBalance(owner, 'confirmed'),
    getWalletTokenBalances(owner.toBase58())
      .catch(() => null)
      .then((list) => list ?? balancesFromChain(owner)),
  ]);
  const lamports = BigInt(lamportsNumber);
  // Wrapped SOL is left out: payments in SOL spend the wallet's native balance.
  const tokens = spl.filter((t) => t.mint !== SOL_MINT).slice(0, MAX_TOKENS);
  const sol: WalletTokenBalance[] = lamports > BigInt(0) ? [{ mint: SOL_MINT, amountRaw: lamports, decimals: 9 }] : [];
  const markets = await getTokenMarkets([SOL_MINT, ...tokens.map((t) => t.mint)]);
  return { lamports, sol, tokens, markets };
}

export async function getHoldings(invoice: InvoiceRow, owner: PublicKey): Promise<HoldingsResult> {
  const { lamports, sol, tokens, markets } = await readBalances(owner);

  const usdMicros = BigInt(invoice.usd_micros);
  const holdings: Holding[] = [];
  for (const t of [...sol, ...tokens]) {
    const market = markets.get(t.mint);
    if (!market?.priceUsd) continue;
    const valueUsd = usdValueOf(t.amountRaw, t.decimals, market.priceUsd);
    if (!(valueUsd >= 0.01)) continue;

    let need: bigint;
    try {
      need = amountNeeded(usdMicros, invoice.auto_convert, t.mint, market.priceUsd, t.decimals);
    } catch {
      continue;
    }
    if (t.mint === SOL_MINT) need += invoice.auto_convert ? SOL_RESERVE_SWAP : SOL_RESERVE;

    holdings.push({
      mint: t.mint,
      symbol: CURATED_TOKENS.find((c) => c.mint === t.mint)?.symbol ?? market.symbol ?? 'TOKEN',
      image: market.image,
      decimals: t.decimals,
      amountRaw: t.amountRaw.toString(),
      valueUsd,
      enough: lamports >= MIN_FEE_LAMPORTS && t.amountRaw >= need,
    });
  }

  holdings.sort((a, b) => Number(b.enough) - Number(a.enough) || b.valueUsd - a.valueUsd);
  return { holdings: holdings.slice(0, MAX_SHOWN), lowSol: lamports < LOW_SOL_LAMPORTS };
}

/** SOL and every token in a wallet that has a market price, largest value first. */
export async function getWalletAssets(owner: PublicKey): Promise<WalletAsset[]> {
  const { sol, tokens, markets } = await readBalances(owner);
  const assets: WalletAsset[] = [];
  for (const t of [...sol, ...tokens]) {
    const market = markets.get(t.mint);
    if (!market?.priceUsd) continue;
    const valueUsd = usdValueOf(t.amountRaw, t.decimals, market.priceUsd);
    if (!(valueUsd >= 0.01)) continue;
    assets.push({
      mint: t.mint,
      symbol: CURATED_TOKENS.find((c) => c.mint === t.mint)?.symbol ?? market.symbol ?? 'TOKEN',
      name: t.mint === SOL_MINT ? 'Solana' : market.name,
      image: market.image,
      decimals: t.decimals,
      amountRaw: t.amountRaw.toString(),
      priceUsd: market.priceUsd,
      valueUsd,
    });
  }
  return assets.sort((a, b) => b.valueUsd - a.valueUsd);
}
