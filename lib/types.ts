import type { FiatCurrency } from './config';

export type Level = 'green' | 'yellow' | 'red';

export interface FiatRates {
  /** Units of each fiat per 1 USD, as decimal strings. */
  perUsd: Record<FiatCurrency, string>;
  fetchedAt: string;
}

/** Row shapes as stored in Supabase. */
export interface InvoiceRow {
  id: string;
  recipient: string;
  freelancer_name: string;
  client_name: string | null;
  description: string;
  fiat_currency: FiatCurrency;
  fiat_amount: number | string;
  fx_rate: number | string;
  usd_micros: number | string;
  locked_at: string;
  auto_convert: boolean;
  status: 'pending' | 'paid' | 'cancelled';
  paid_at: string | null;
  paid_signature: string | null;
  paid_quote_id: string | null;
  /** Calendar date (YYYY-MM-DD) the freelancer asked to be paid by. Null means on receipt. */
  due_date: string | null;
  /** When the client first opened the payment page. */
  viewed_at: string | null;
  created_at: string;
}

export interface ProfileRow {
  wallet: string;
  username: string;
  display_name: string;
  bio: string | null;
  default_currency: FiatCurrency;
  auto_convert: boolean;
  created_at: string;
  updated_at: string;
}

export interface TemplateRow {
  id: string;
  owner: string;
  description: string;
  fiat_currency: FiatCurrency;
  fiat_amount: number | string;
  auto_convert: boolean;
  created_at: string;
}

export interface QuoteRow {
  id: string;
  invoice_id: string;
  mint: string;
  symbol: string;
  decimals: number;
  token_program: string;
  price_usd: string;
  amount_raw: string;
  receive_mint: string;
  receive_raw: string;
  receive_decimals: number;
  reference: string;
  auto_convert: boolean;
  expires_at: string;
  status: 'open' | 'paid';
  signature: string | null;
  created_at: string;
}

/** What the browser gets. Amounts are strings so nothing loses precision. */
export interface PublicInvoice {
  id: string;
  recipient: string;
  freelancerName: string;
  clientName: string | null;
  description: string;
  currency: FiatCurrency;
  fiatAmount: string;
  fxRate: string;
  usdMicros: string;
  lockedAt: string;
  autoConvert: boolean;
  status: InvoiceRow['status'];
  dueDate: string | null;
}

export interface PublicProfile {
  wallet: string;
  username: string;
  displayName: string;
  bio: string | null;
  defaultCurrency: FiatCurrency;
  autoConvert: boolean;
}

export interface PublicTemplate {
  id: string;
  description: string;
  currency: FiatCurrency;
  fiatAmount: string;
  autoConvert: boolean;
}

/** One row of the freelancer's history. */
export interface HistoryItem {
  id: string;
  freelancerName: string;
  createdAt: string;
  status: InvoiceRow['status'];
  clientName: string | null;
  description: string;
  currency: FiatCurrency;
  fiatAmount: string;
  usdMicros: string;
  autoConvert: boolean;
  paidAt: string | null;
  dueDate: string | null;
  viewedAt: string | null;
}

export interface PaidDetails {
  at: string;
  signature: string;
  paidSymbol: string;
  paidRaw: string;
  paidDecimals: number;
  receivedRaw: string;
  receivedDecimals: number;
  receivedSymbol: string;
  converted: boolean;
}

export interface TokenOption {
  mint: string;
  symbol: string;
  name: string | null;
  image: string | null;
  priceUsd: string | null;
  /** 24h price change in percent, from CoinGecko. */
  change24h: number | null;
}

/** A Solana token found by name, ticker or address. */
export interface SearchToken {
  mint: string;
  symbol: string;
  name: string | null;
  image: string | null;
  priceUsd: string;
  /** Liquidity across the pools the search returned. */
  liquidityUsd: number;
}

/** Every payment made through Tender, for the landing page: how many, how much, in which tokens. */
export interface PaidStats {
  invoices: number;
  usdMicros: string;
  tokens: { mint: string; symbol: string; image: string | null; count: number }[];
}

/** One thing that happened to an invoice, for its activity list. */
export interface ActivityEvent {
  kind: 'created' | 'opened' | 'quoted' | 'paid' | 'cancelled';
  /** Null when the time wasn't recorded (cancellations). */
  at: string | null;
  text: string;
  href?: string | null;
}

/** One pool a token trades in, from CoinGecko's on-chain data. */
export interface TokenPool {
  address: string;
  name: string;
  dex: string | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  /** This token's price in the pool. */
  priceUsd: string | null;
  /** 24h price change in percent, when the token is the pool's base token. */
  change24h: number | null;
}

/** Something in the freelancer's wallet that has a market price. */
export interface WalletAsset {
  mint: string;
  symbol: string;
  name: string | null;
  image: string | null;
  decimals: number;
  amountRaw: string;
  priceUsd: string;
  valueUsd: number;
}

/** A token in the payer's connected wallet, priced for one invoice. */
export interface Holding {
  mint: string;
  symbol: string;
  image: string | null;
  decimals: number;
  amountRaw: string;
  valueUsd: number;
  /** The balance covers this invoice (for SOL, with some left for network fees). */
  enough: boolean;
}

export interface HoldingsResult {
  holdings: Holding[];
  /** The wallet has too little SOL to pay network fees. */
  lowSol: boolean;
}

export interface TokenSummary {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  decimals: number;
  priceUsd: string;
}

/** CoinGecko on-chain safety fields, normalised. */
export interface TokenSafetyData {
  gtScore: number | null;
  gtVerified: boolean;
  mintAuthority: 'yes' | 'no' | null;
  freezeAuthority: 'yes' | 'no' | null;
  honeypot: boolean | null;
  holdersCount: number | null;
  top10Pct: number | null;
}

export interface SafetyCheck {
  id: 'native' | 'gt' | 'honeypot' | 'freeze' | 'mint' | 'holders' | 'delegate' | 'fee' | 'hook';
  /** Row name, e.g. "Freeze authority". */
  label: string;
  /** Short value for the row, e.g. "None" or "97/100". */
  value: string;
  /** Plain-English explanation, shown when the row needs attention. */
  detail: string;
  level: Level | 'info';
}

export interface SafetyReport {
  level: Level;
  title: string;
  gtScore: number | null;
  checks: SafetyCheck[];
  blocked: string | null;
  dataAvailable: boolean;
}

export interface LiquidityReport {
  level: Level;
  title: string;
  detail: string;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  impactPct: number | null;
  routeFound: boolean;
  blocked: string | null;
}

export interface PublicQuote {
  id: string;
  mint: string;
  symbol: string;
  decimals: number;
  amountRaw: string;
  receiveMint: string;
  receiveRaw: string;
  receiveDecimals: number;
  autoConvert: boolean;
  priceUsd: string;
  expiresAt: string;
  payLink: string;
}

export interface QuoteResult {
  token: TokenSummary;
  safety: SafetyReport;
  liquidity: LiquidityReport;
  quote: PublicQuote | null;
  blocked: string | null;
}

export interface StatusResult {
  status: InvoiceRow['status'];
  paid: PaidDetails | null;
}
