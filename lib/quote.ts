import 'server-only';
import { Keypair } from '@solana/web3.js';
import {
  CURATED_TOKENS,
  MOVE_BUFFER_BPS,
  QUOTE_TTL_SECONDS,
  SLIPPAGE_BPS,
  SOL_MINT,
  USDC_DECIMALS,
  USDC_MINT,
} from './config';
import { CoinGeckoError, getTokenMarket, getTokenSafety } from './coingecko';
import { insertQuote } from './db';
import { jupiterBuild, JupiterError } from './jupiter';
import { addBps, ceilDiv, tokenAmountForUsd, usdValueOf } from './rate-lock';
import { assessLiquidity, assessSafety } from './safety';
import { getMintInfo, toPublicKey, type MintInfo } from './solana';
import { payLink } from './solana-pay';
import type { InvoiceRow, QuoteResult, TokenSummary } from './types';

const U64_MAX = BigInt('18446744073709551615');

export class QuoteError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Loss (%) from selling `inRaw` for USDC on Jupiter, against CoinGecko's price. */
function impactPct(inRaw: bigint, decimals: number, priceUsd: string, outUsdcRaw: bigint): number {
  const fair = usdValueOf(inRaw, decimals, priceUsd);
  if (fair <= 0) return 0;
  const executed = Number(outUsdcRaw) / 10 ** USDC_DECIMALS;
  return Math.max(0, (1 - executed / fair) * 100);
}

/**
 * Soft-locks a token amount for an invoice: prices the token with CoinGecko, runs the
 * safety and liquidity checks, and stores a 5-minute quote with its own reference key.
 */
export async function createQuote(invoice: InvoiceRow, mintInput: unknown): Promise<QuoteResult> {
  const mintKey = toPublicKey(mintInput);
  if (!mintKey) throw new QuoteError(400, 'That is not a valid Solana token address.');
  const mint = mintKey.toBase58();

  let mintInfo: MintInfo | null;
  try {
    mintInfo = await getMintInfo(mintKey);
  } catch {
    throw new QuoteError(503, 'Could not reach Solana to read this token. Try again in a moment.');
  }
  if (!mintInfo) throw new QuoteError(400, 'That address is not a token on Solana mainnet.');

  const [market, safetyData] = await Promise.all([
    getTokenMarket(mint).catch((e) => {
      if (e instanceof CoinGeckoError) return 'unavailable' as const;
      throw e;
    }),
    getTokenSafety(mint).catch(() => null),
  ]);
  if (market === 'unavailable') {
    throw new QuoteError(503, 'Live prices from CoinGecko are unavailable right now. Try again in a minute.');
  }
  if (!market?.priceUsd) throw new QuoteError(422, 'CoinGecko has no price for this token, so it cannot be used to pay.');

  const price = market.priceUsd;
  const decimals = mintInfo.decimals;
  const symbol =
    CURATED_TOKENS.find((t) => t.mint === mint)?.symbol ?? (mint === SOL_MINT ? 'SOL' : market.symbol || 'TOKEN');
  const token: TokenSummary = { mint, symbol, name: market.name ?? symbol, image: market.image, decimals, priceUsd: price };

  const usdMicros = BigInt(invoice.usd_micros);
  const autoConvert = invoice.auto_convert;

  let amountRaw: bigint;
  let receiveMint: string;
  let receiveRaw: bigint;
  let receiveDecimals: number;
  let routeFound = true;
  let impact: number | null = null;
  let planBlocked: string | null = null;

  if (mint === USDC_MINT) {
    // Paying in USDC: no conversion, the invoice value moves 1:1.
    amountRaw = usdMicros;
    receiveMint = USDC_MINT;
    receiveRaw = usdMicros;
    receiveDecimals = USDC_DECIMALS;
  } else if (autoConvert) {
    // The freelancer gets exactly the invoice value in USDC. Size the input from CoinGecko's price
    // plus slippage and a cushion for price moves inside the 5-minute lock.
    receiveMint = USDC_MINT;
    receiveRaw = usdMicros;
    receiveDecimals = USDC_DECIMALS;
    let input = addBps(tokenAmountForUsd(usdMicros, price, decimals), SLIPPAGE_BPS + MOVE_BUFFER_BPS);
    const target = addBps(receiveRaw, MOVE_BUFFER_BPS);
    try {
      const build = await jupiterBuild({
        inputMint: mint,
        outputMint: USDC_MINT,
        amount: input,
        taker: invoice.recipient,
        slippageBps: SLIPPAGE_BPS,
      });
      const minOut = BigInt(build.otherAmountThreshold);
      impact = impactPct(input, decimals, price, BigInt(build.outAmount));
      if (minOut <= BigInt(0)) routeFound = false;
      else if (minOut < target) input = addBps(ceilDiv(input * target, minOut), 20);
    } catch (e) {
      if (e instanceof JupiterError && e.status >= 500) {
        throw new QuoteError(503, 'Jupiter is unavailable right now, so this token cannot be converted. Try again in a minute.');
      }
      routeFound = false;
    }
    amountRaw = input;
  } else {
    // The freelancer receives this token directly.
    amountRaw = tokenAmountForUsd(usdMicros, price, decimals);
    receiveMint = mint;
    receiveRaw = amountRaw;
    receiveDecimals = decimals;
    if (mintInfo.transferFeeBps > 0 || mintInfo.hasTransferHook) {
      planBlocked = `${symbol} takes a fee or runs extra code on every transfer, so the freelancer could receive less than the invoice. Choose another token.`;
    }
    // How much would the freelancer lose selling this for USDC?
    try {
      const build = await jupiterBuild({
        inputMint: mint,
        outputMint: USDC_MINT,
        amount: amountRaw,
        taker: invoice.recipient,
        slippageBps: SLIPPAGE_BPS,
      });
      impact = impactPct(amountRaw, decimals, price, BigInt(build.outAmount));
    } catch (e) {
      // A Jupiter outage says nothing about liquidity; only a refused route does.
      if (!(e instanceof JupiterError && e.status >= 500)) routeFound = false;
    }
  }

  if (amountRaw > U64_MAX) planBlocked = `This payment is too large to send in ${symbol}. Choose another token.`;

  const safety = assessSafety(mint, symbol, safetyData, mintInfo);
  const liquidity = assessLiquidity({
    mint,
    symbol,
    autoConvert,
    reserveUsd: market.reserveUsd,
    volume24hUsd: market.volume24hUsd,
    impactPct: impact,
    routeFound,
  });

  const blocked = safety.blocked ?? liquidity.blocked ?? planBlocked;
  if (blocked) return { token, safety, liquidity, quote: null, blocked };

  const row = await insertQuote({
    invoice_id: invoice.id,
    mint,
    symbol,
    decimals,
    token_program: mintInfo.programId.toBase58(),
    price_usd: price,
    amount_raw: amountRaw.toString(),
    receive_mint: receiveMint,
    receive_raw: receiveRaw.toString(),
    receive_decimals: receiveDecimals,
    reference: Keypair.generate().publicKey.toBase58(),
    auto_convert: autoConvert,
    expires_at: new Date(Date.now() + QUOTE_TTL_SECONDS * 1000).toISOString(),
  });

  return {
    token,
    safety,
    liquidity,
    blocked: null,
    quote: {
      id: row.id,
      mint,
      symbol,
      decimals,
      amountRaw: row.amount_raw,
      receiveMint,
      receiveRaw: row.receive_raw,
      receiveDecimals,
      autoConvert,
      priceUsd: price,
      expiresAt: row.expires_at,
      payLink: payLink(row.id),
    },
  };
}
