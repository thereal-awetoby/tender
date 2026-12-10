import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getFiatPerUsd } from "@/lib/coingecko";
import { fiatToUsdMicros } from "@/lib/money";
import { isValidPubkey } from "@/lib/solana";
import { getAppUrl } from "@/lib/config";

export const dynamic = "force-dynamic";

const CURRENCIES = ["USD", "NGN", "EUR", "GBP"] as const;
type Currency = (typeof CURRENCIES)[number];

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(req: Request) {
  try {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const b = (body ?? {}) as Record<string, unknown>;
  const freelancerName = String(b.freelancerName ?? "").trim();
  const clientName = String(b.clientName ?? "").trim();
  const description = String(b.description ?? "").trim();
  const currency = String(b.currency ?? "").trim().toUpperCase();
  const amount = String(b.amount ?? "").trim();
  const freelancerWallet = String(b.freelancerWallet ?? "").trim();
  const autoConvertUsdc = Boolean(b.autoConvertUsdc);

  if (!freelancerName) return badRequest("Freelancer name is required.");
  if (freelancerName.length > 80) return badRequest("Freelancer name is too long.");
  if (!clientName) return badRequest("Client name is required.");
  if (clientName.length > 80) return badRequest("Client name is too long.");
  if (description.length > 500) return badRequest("Description is too long (max 500 chars).");
  if (!CURRENCIES.includes(currency as Currency)) {
    return badRequest("Currency must be one of USD, NGN, EUR, GBP.");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
    return badRequest("Amount must be a positive number with up to 2 decimal places.");
  }
  if (Number(amount) > 999_999_999) return badRequest("Amount is too large.");
  if (!isValidPubkey(freelancerWallet)) {
    return badRequest("Freelancer wallet is not a valid Solana address.");
  }

  // 1. Fetch live FX rate from CoinGecko and lock it.
  let fxRate: string;
  try {
    fxRate = await getFiatPerUsd(currency as Currency);
  } catch (err) {
    console.error("FX rate fetch failed:", err);
    return NextResponse.json(
      { error: "Could not fetch live exchange rate from CoinGecko. Try again in a moment." },
      { status: 502 },
    );
  }

  // 2. Calculate USD micros (source of truth).
  let usdMicros: bigint;
  try {
    usdMicros = fiatToUsdMicros(amount, fxRate);
  } catch (err) {
    console.error("usd_micros calculation failed:", err);
    return badRequest("Could not calculate USD value for this amount.");
  }
  if (usdMicros <= 0n) {
    return badRequest("Amount is too small to invoice.");
  }

  // 3. Save to Supabase.
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("invoices")
    .insert({
      freelancer_name: freelancerName,
      client_name: clientName,
      description,
      currency,
      amount_fiat: amount,
      fx_rate: fxRate,
      usd_micros: Number(usdMicros),
      freelancer_wallet: freelancerWallet,
      auto_convert_usdc: autoConvertUsdc,
      status: "pending",
    })
    .select()
    .single();

  if (error || !data) {
    console.error("Supabase insert failed:", error);
    return NextResponse.json({ error: "Failed to save invoice." }, { status: 500 });
  }

  const payUrl = `${getAppUrl(req.url)}/pay/${data.id}`;

  return NextResponse.json({
    invoice: data,
    payUrl,
  });
  } catch (err) {
    console.error("Create invoice error:", err);
    const message = err instanceof Error ? err.message : "Internal server error.";
    if (message.includes("Supabase config")) {
      return NextResponse.json(
        { error: "Server is not configured (missing Supabase env vars)." },
        { status: 500 },
      );
    }
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
