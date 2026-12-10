import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { getSupabaseAdmin } from "@/lib/supabase";
import { buildDirectTransferTx, finalizeJupiterTx, isValidPubkey } from "@/lib/solana";
import { getJupiterQuote, buildJupiterSwapTx } from "@/lib/jupiter";
import { USDC_MINT } from "@/lib/tokens";
import { getAppUrl } from "@/lib/config";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
};

function corsJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: CORS_HEADERS });
}

function corsError(message: string, status = 400) {
  return NextResponse.json({ error: message, message }, { status, headers: CORS_HEADERS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  req: Request,
  { params }: { params: { quoteId: string } },
) {
  // Solana Pay transaction request GET: return label and icon.
  try {
    const { quoteId } = params;
    const supabase = getSupabaseAdmin();
    const { data: quote } = await supabase
      .from("quotes")
      .select("id, token_symbol, token_amount_display, invoice_id")
      .eq("id", quoteId)
      .single();

    let label = "Solana Invoice";
    if (quote) {
      label = `Pay ${quote.token_amount_display} ${quote.token_symbol}`;
    }

    return corsJson({
      label,
      icon: `${getAppUrl(req.url)}/icon.svg`,
    });
  } catch {
    return corsJson({
      label: "Solana Invoice",
      icon: `${getAppUrl(req.url)}/icon.svg`,
    });
  }
}

export async function POST(
  req: Request,
  { params }: { params: { quoteId: string } },
) {
  try {
  const { quoteId } = params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return corsError("Invalid JSON body.");
  }

  const account = String((body as Record<string, unknown>)?.account ?? "").trim();
  if (!isValidPubkey(account)) {
    return corsError("Missing or invalid account (payer wallet address).");
  }
  const payer = new PublicKey(account);

  const supabase = getSupabaseAdmin();

  // Load quote
  const { data: quote, error: qErr } = await supabase
    .from("quotes")
    .select("*")
    .eq("id", quoteId)
    .single();

  if (qErr || !quote) {
    return corsError("Quote not found.", 404);
  }

  // Check expiry
  if (new Date(quote.expires_at).getTime() < Date.now()) {
    return corsError("Quote expired. Please refresh the page to get a new rate.", 410);
  }

  // Load invoice
  const { data: inv, error: invErr } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", quote.invoice_id)
    .single();

  if (invErr || !inv) {
    return corsError("Invoice not found.", 404);
  }

  if (inv.status === "paid") {
    return corsError("This invoice has already been paid.", 409);
  }

  const recipient = new PublicKey(inv.freelancer_wallet);
  const reference = new PublicKey(quote.reference_key);
  const amountRaw = BigInt(quote.token_amount_raw);
  const isAutoConvert = inv.auto_convert_usdc && quote.token_mint !== USDC_MINT;

  try {
    let transaction: import("@solana/web3.js").VersionedTransaction;

    if (isAutoConvert) {
      // Swap token -> USDC, deliver USDC to freelancer.
      const jupQuote = await getJupiterQuote({
        inputMint: quote.token_mint,
        outputMint: USDC_MINT,
        amount: amountRaw.toString(),
        slippageBps: 100,
        swapMode: "ExactIn",
      });
      if (!jupQuote) {
        return corsError(
          "No swap route available for this token right now. Try another token or ask the freelancer to disable auto-convert.",
          422,
        );
      }

      // Destination: freelancer's USDC ATA.
      const destAta = getAssociatedTokenAddressSync(
        new PublicKey(USDC_MINT),
        recipient,
        false,
        TOKEN_PROGRAM_ID,
      );

      const swapTxBase64 = await buildJupiterSwapTx({
        quoteResponse: jupQuote,
        userPublicKey: payer.toBase58(),
        destinationTokenAccount: destAta.toBase58(),
        wrapAndUnwrapSol: true,
      });

      transaction = await finalizeJupiterTx({
        base64Tx: swapTxBase64,
        reference,
        payer,
        recipient,
        outputMint: USDC_MINT,
        memo: `Solana Invoice ${inv.id} | ${quote.token_amount_display} ${quote.token_symbol}`,
      });
    } else {
      // Direct transfer (token or SOL) to freelancer.
      transaction = await buildDirectTransferTx({
        payer,
        recipient,
        mint: quote.token_mint,
        amountRaw,
        decimals: quote.token_decimals,
        reference,
        memo: `Solana Invoice ${inv.id} | ${quote.token_amount_display} ${quote.token_symbol}`,
      });
    }

    // Serialize. The transaction is unsigned (payer will sign in wallet).
    const serialized = Buffer.from(transaction.serialize()).toString("base64");

    const message = isAutoConvert
      ? `Pay ${quote.token_amount_display} ${quote.token_symbol} (auto-converts to USDC) for invoice ${inv.id.slice(0, 8)}`
      : `Pay ${quote.token_amount_display} ${quote.token_symbol} for invoice ${inv.id.slice(0, 8)}`;

    return corsJson({
      transaction: serialized,
      message,
    });
  } catch (err) {
    console.error("Failed to build payment transaction:", err);
    const msg = err instanceof Error ? err.message : "Unknown error";
    return corsError(`Could not build transaction: ${msg}`, 500);
  }
  } catch (err) {
    console.error("Pay endpoint error:", err);
    const msg = err instanceof Error ? err.message : "Unknown error";
    if (msg.includes("Supabase config")) {
      return corsError("Server is not configured (missing Supabase env vars).", 500);
    }
    return corsError("Internal server error.", 500);
  }
}
