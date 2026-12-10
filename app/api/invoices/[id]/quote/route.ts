import { NextResponse } from "next/server";
import { Keypair } from "@solana/web3.js";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getTokenPriceUsd, getTokenMarketData, getTokenSafetyData } from "@/lib/coingecko";
import { getJupiterQuote } from "@/lib/jupiter";
import {
  usdMicrosToTokenRaw,
  formatTokenAmount,
  toPlainDecimal,
  executionLossBps,
  pctToBps,
} from "@/lib/money";
import {
  getMintDecimals,
  getMintAuthorities,
  getTopHolderPct,
  isValidPubkey,
} from "@/lib/solana";
import { KNOWN_TOKEN_BY_MINT, SOL_MINT, USDC_MINT } from "@/lib/tokens";
import type { LiquidityInfo, QuoteResponse, SafetyInfo, TokenInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

const QUOTE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  try {
  const { id } = params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body.");
  }
  const mint = String((body as Record<string, unknown>)?.mint ?? "").trim();
  if (!isValidPubkey(mint)) return badRequest("Invalid token mint address.");

  const supabase = getSupabaseAdmin();
  const { data: invoice, error: invErr } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", id)
    .single();

  if (invErr || !invoice) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }
  if (invoice.status === "paid") {
    return NextResponse.json({ error: "This invoice is already paid." }, { status: 409 });
  }

  // --- Resolve token identity ---
  const known = KNOWN_TOKEN_BY_MINT.get(mint);

  // Decimals: trust known list, else read from chain.
  let decimals: number;
  let tokenProgram = "token";
  if (known) {
    decimals = known.decimals;
  } else {
    try {
      const mintInfo = await getMintDecimals(mint);
      decimals = mintInfo.decimals;
      tokenProgram = mintInfo.programId.toBase58();
    } catch (err) {
      console.error("Failed to read mint:", err);
      return badRequest("Could not read this token mint on Solana. Check the address.");
    }
  }

  // --- Fetch price + market + safety in parallel ---
  const [priceUsd, market, safetyData] = await Promise.all([
    getTokenPriceUsd(mint),
    getTokenMarketData(mint),
    getTokenSafetyData(mint),
  ]);

  // Price: prefer on-chain market price, fall back to simple price.
  const resolvedPrice = market?.priceUsd ?? priceUsd;
  if (!resolvedPrice) {
    return NextResponse.json(
      {
        error:
          "No USD price found for this token on CoinGecko. Try a different token, or use one of the suggested tokens.",
      },
      { status: 422 },
    );
  }

  // --- Calculate locked token amount ---
  const usdMicros = BigInt(invoice.usd_micros);
  let tokenAmountRaw: bigint;
  try {
    tokenAmountRaw = usdMicrosToTokenRaw(usdMicros, resolvedPrice, decimals);
  } catch (err) {
    console.error("Amount calculation failed:", err);
    return NextResponse.json({ error: "Failed to calculate token amount." }, { status: 500 });
  }
  if (tokenAmountRaw <= 0n) {
    return NextResponse.json({ error: "Calculated token amount is zero." }, { status: 400 });
  }

  const tokenSymbol = known?.symbol ?? market?.symbol ?? safetyData?.symbol ?? "TOKEN";
  const tokenName = known?.name ?? market?.name ?? safetyData?.name ?? "Unknown token";
  const tokenLogo = known?.logo ?? market?.imageUrl ?? safetyData?.imageUrl ?? undefined;
  const tokenAmountDisplay = formatTokenAmount(tokenAmountRaw, decimals);

  // --- Safety info ---
  const safety: SafetyInfo = await buildSafetyInfo(mint, safetyData);

  // --- Liquidity / execution loss ---
  const liquidity = await estimateLiquidity({
    mint,
    tokenAmountRaw,
    tokenDecimals: decimals,
    usdMicros,
    tokenPriceUsd: resolvedPrice,
  });

  // --- Create quote ---
  const reference = Keypair.generate().publicKey.toBase58();
  const now = Date.now();
  const expiresAt = new Date(now + QUOTE_TTL_MS).toISOString();

  const quoteRow = {
    invoice_id: id,
    token_mint: mint,
    token_symbol: tokenSymbol,
    token_decimals: decimals,
    token_price_usd: resolvedPrice,
    token_amount_raw: tokenAmountRaw.toString(),
    token_amount_display: tokenAmountDisplay,
    usd_micros: Number(usdMicros),
    expires_at: expiresAt,
    price_impact_bps: liquidity.priceImpactBps,
    execution_loss_bps: liquidity.executionLossBps,
    reference_key: reference,
    status: "active",
  };

  const { data: quote, error: qErr } = await supabase
    .from("quotes")
    .insert(quoteRow)
    .select()
    .single();

  if (qErr || !quote) {
    console.error("Quote insert failed:", qErr);
    return NextResponse.json({ error: "Failed to create quote." }, { status: 500 });
  }

  const token: TokenInfo = {
    mint,
    symbol: tokenSymbol,
    name: tokenName,
    decimals,
    logoURI: tokenLogo,
    priceUsd: resolvedPrice,
  };

  const response: QuoteResponse = {
    quote,
    token,
    safety,
    liquidity,
    invoice: {
      id: invoice.id,
      currency: invoice.currency,
      amount_fiat: invoice.amount_fiat,
      usd_micros: invoice.usd_micros,
      auto_convert_usdc: invoice.auto_convert_usdc,
      freelancer_wallet: invoice.freelancer_wallet,
      status: invoice.status,
    },
  };

  return NextResponse.json(response);
  } catch (err) {
    console.error("Quote error:", err);
    const message = err instanceof Error ? err.message : "Internal server error.";
    if (message.includes("Supabase config")) {
      return NextResponse.json({ error: "Server is not configured (missing Supabase env vars)." }, { status: 500 });
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

function normalizeAuthority(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (!s || s.toLowerCase() === "null" || s.toLowerCase() === "none" || s === "0") return null;
  // Some APIs return "Revoked" / "Disabled" strings
  const lower = s.toLowerCase();
  if (lower === "revoked" || lower === "disabled" || lower === "no") return null;
  return s;
}

async function buildSafetyInfo(
  mint: string,
  safetyData: Awaited<ReturnType<typeof getTokenSafetyData>>,
): Promise<SafetyInfo> {
  // SOL is the native token — wrapped SOL mint authorities are not meaningful risk signals.
  if (mint === SOL_MINT) {
    return {
      gtScore: safetyData?.gtScore ?? null,
      mintAuthority: null,
      freezeAuthority: null,
      isHoneypot: false,
      holderCount: safetyData?.holderCount ?? null,
      top10HolderPct: null,
      flags: [],
    };
  }

  const flags: string[] = [];

  // Mint/freeze authority: prefer CoinGecko, fall back to on-chain.
  let mintAuthority = normalizeAuthority(safetyData?.mintAuthority);
  let freezeAuthority = normalizeAuthority(safetyData?.freezeAuthority);
  let holderPct = safetyData?.top10HolderPct ?? null;

  if (!safetyData) {
    // Fallback to on-chain data
    const onchain = await getMintAuthorities(mint);
    if (onchain) {
      mintAuthority = normalizeAuthority(onchain.mintAuthority);
      freezeAuthority = normalizeAuthority(onchain.freezeAuthority);
    }
  }

  // Holder concentration: fall back to RPC if CoinGecko didn't have it.
  if (holderPct === null && mint !== SOL_MINT) {
    holderPct = await getTopHolderPct(mint);
  }

  const isHoneypot = safetyData?.isHoneypot ?? null;
  const gtScore = safetyData?.gtScore ?? null;

  if (isHoneypot === true) flags.push("Honeypot flag detected");
  if (mintAuthority) flags.push("Mint authority is active (supply can be increased)");
  if (freezeAuthority) flags.push("Freeze authority is active (tokens can be frozen)");
  if (holderPct !== null && holderPct >= 50) flags.push(`High holder concentration (top 10 hold ${holderPct.toFixed(1)}%)`);
  if (gtScore !== null && gtScore < 50) flags.push(`Low GT Score (${gtScore})`);

  return {
    gtScore,
    mintAuthority,
    freezeAuthority,
    isHoneypot,
    holderCount: safetyData?.holderCount ?? null,
    top10HolderPct: holderPct,
    flags,
  };
}

async function estimateLiquidity(opts: {
  mint: string;
  tokenAmountRaw: bigint;
  tokenDecimals: number;
  usdMicros: bigint;
  tokenPriceUsd: string;
}): Promise<LiquidityInfo> {
  const { mint, tokenAmountRaw, usdMicros } = opts;

  // USDC -> USDC is a no-op.
  if (mint === USDC_MINT) {
    return {
      priceImpactBps: 0,
      executionLossBps: 0,
      estimatedOutputUsd: (Number(usdMicros) / 1_000_000).toFixed(2),
      routeFound: true,
      warning: "none",
      warningMessage: null,
    };
  }

  try {
    const quote = await getJupiterQuote({
      inputMint: mint,
      outputMint: USDC_MINT,
      amount: tokenAmountRaw.toString(),
      slippageBps: 100,
      swapMode: "ExactIn",
    });

    if (!quote) {
      return {
        priceImpactBps: null,
        executionLossBps: null,
        estimatedOutputUsd: null,
        routeFound: false,
        warning: "high",
        warningMessage:
          "No swap route found on Jupiter for this token. It may be very illiquid or untradeable. The freelancer may not be able to convert it.",
      };
    }

    const outAmount = BigInt(quote.outAmount); // USDC base units (6 decimals)
    const expectedOut = usdMicros; // same scale as USDC base units
    const lossBps = executionLossBps(expectedOut, outAmount);
    const impactBps = pctToBps(quote.priceImpactPct);
    const estimatedOutputUsd = (Number(outAmount) / 1_000_000).toFixed(2);

    let warning: LiquidityInfo["warning"] = "none";
    let warningMessage: string | null = null;

    if (lossBps > 500 || impactBps > 500) {
      warning = "high";
      warningMessage = `Estimated execution loss is ~${lossBps.toFixed(0)} bps (${(lossBps / 100).toFixed(2)}%). This token has very thin liquidity — converting it would lose a meaningful chunk of the invoice value.`;
    } else if (lossBps > 100 || impactBps > 100) {
      warning = "moderate";
      warningMessage = `Estimated execution loss is ~${lossBps.toFixed(0)} bps (${(lossBps / 100).toFixed(2)}%). Liquidity is somewhat thin — conversion will cost a bit more than usual.`;
    } else if (lossBps > 50) {
      warning = "moderate";
      warningMessage = `Estimated execution loss is ~${lossBps.toFixed(0)} bps (${(lossBps / 100).toFixed(2)}%). Small but noticeable slippage for this size.`;
    }

    return {
      priceImpactBps: impactBps,
      executionLossBps: lossBps,
      estimatedOutputUsd,
      routeFound: true,
      warning,
      warningMessage,
    };
  } catch (err) {
    console.error("Jupiter quote failed:", err);
    return {
      priceImpactBps: null,
      executionLossBps: null,
      estimatedOutputUsd: null,
      routeFound: false,
      warning: "moderate",
      warningMessage:
        "Could not estimate execution loss (Jupiter quote unavailable). Check liquidity before paying.",
    };
  }
}
