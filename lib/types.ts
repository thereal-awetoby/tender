export type Currency = "USD" | "NGN" | "EUR" | "GBP";
export type InvoiceStatus = "pending" | "paid";

export interface Invoice {
  id: string;
  created_at: string;
  freelancer_name: string;
  client_name: string;
  description: string;
  currency: Currency;
  amount_fiat: string; // numeric comes back as string from supabase
  fx_rate: string; // fiat per 1 USD
  usd_micros: number; // bigint in DB, but JS number is safe up to 2^53; $9T in micros is within range
  freelancer_wallet: string;
  auto_convert_usdc: boolean;
  status: InvoiceStatus;
  paid_at: string | null;
  paid_signature: string | null;
  paid_mint: string | null;
  paid_amount_raw: string | null;
  paid_amount_display: string | null;
}

export interface Quote {
  id: string;
  created_at: string;
  invoice_id: string;
  token_mint: string;
  token_symbol: string;
  token_decimals: number;
  token_price_usd: string;
  token_amount_raw: string;
  token_amount_display: string;
  usd_micros: number;
  expires_at: string;
  price_impact_bps: number | null;
  execution_loss_bps: number | null;
  reference_key: string;
  status: "active" | "expired" | "paid";
}

export interface TokenInfo {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
  priceUsd: string | null;
}

export interface SafetyInfo {
  gtScore: number | null;
  mintAuthority: string | null; // null/"revoked" means safe
  freezeAuthority: string | null;
  isHoneypot: boolean | null;
  holderCount: number | null;
  top10HolderPct: number | null; // 0-100
  flags: string[];
}

export interface LiquidityInfo {
  priceImpactBps: number | null;
  executionLossBps: number | null;
  estimatedOutputUsd: string | null;
  routeFound: boolean;
  warning: "none" | "moderate" | "high";
  warningMessage: string | null;
}

export interface QuoteResponse {
  quote: Quote;
  token: TokenInfo;
  safety: SafetyInfo;
  liquidity: LiquidityInfo;
  invoice: Pick<
    Invoice,
    "id" | "currency" | "amount_fiat" | "usd_micros" | "auto_convert_usdc" | "freelancer_wallet" | "status"
  >;
}
