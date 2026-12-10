import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { findReferenceSignature, verifyTransfer } from "@/lib/solana";
import { SOL_MINT, USDC_MINT } from "@/lib/tokens";
import type { Quote } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
  const { id } = params;
  const supabase = getSupabaseAdmin();

  const { data: invoice, error } = await supabase
    .from("invoices")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !invoice) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  // Already paid — return immediately.
  if (invoice.status === "paid") {
    return NextResponse.json({ invoice, paid: true });
  }

  // Look up recent quotes for this invoice (last 30 minutes is plenty).
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data: quotes } = await supabase
    .from("quotes")
    .select("*")
    .eq("invoice_id", id)
    .gte("created_at", since)
    .order("created_at", { ascending: false });

  const candidates = (quotes ?? []) as Quote[];

  for (const q of candidates) {
    try {
      const found = await findReferenceSignature(q.reference_key);
      if (!found) continue;

      // Determine what we expect the freelancer to have received.
      const isAutoConvert = invoice.auto_convert_usdc && q.token_mint !== USDC_MINT;
      // For auto-convert, the freelancer receives USDC (swap output). For direct, receives the token.
      // The reference key already proves this is our transaction; the amount check is a sanity guard.
      let verifyMint: string;
      let minAmountRaw: bigint;

      if (isAutoConvert) {
        verifyMint = USDC_MINT;
        // usd_micros IS USDC base units (6 decimals). Accept >= 95% to tolerate slippage.
        const usdMicros = BigInt(invoice.usd_micros);
        minAmountRaw = (usdMicros * 95n) / 100n;
      } else {
        verifyMint = q.token_mint;
        // Direct transfer: expect the full locked amount.
        minAmountRaw = BigInt(q.token_amount_raw);
      }

      const ok = await verifyTransfer({
        signature: found.signature,
        recipient: invoice.freelancer_wallet,
        mint: verifyMint,
        minAmountRaw,
      });

      if (!ok) continue;

      // Mark quote and invoice as paid.
      const now = new Date().toISOString();
      await supabase
        .from("quotes")
        .update({ status: "paid" })
        .eq("id", q.id);

      const { data: updated } = await supabase
        .from("invoices")
        .update({
          status: "paid",
          paid_at: now,
          paid_signature: found.signature,
          paid_mint: q.token_mint,
          paid_amount_raw: q.token_amount_raw,
          paid_amount_display: `${q.token_amount_display} ${q.token_symbol}`,
        })
        .eq("id", id)
        .eq("status", "pending") // only flip once
        .select()
        .single();

      return NextResponse.json({
        invoice: updated ?? { ...invoice, status: "paid", paid_signature: found.signature },
        paid: true,
        signature: found.signature,
      });
    } catch (err) {
      console.error("Payment check error for quote", q.id, err);
      // continue checking other quotes
    }
  }

  return NextResponse.json({ invoice, paid: false });
  } catch (err) {
    console.error("Status check error:", err);
    const message = err instanceof Error ? err.message : "Internal server error.";
    if (message.includes("Supabase config")) {
      return NextResponse.json({ error: "Server is not configured (missing Supabase env vars)." }, { status: 500 });
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

