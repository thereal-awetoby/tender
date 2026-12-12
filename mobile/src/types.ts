import type { FiatCurrency } from './config'

// Shapes returned by the Tender API (see lib/types.ts in the web app).

export type InvoiceStatus = 'pending' | 'paid' | 'cancelled'
export type Level = 'green' | 'yellow' | 'red'

export interface PublicInvoice {
  id: string
  recipient: string
  freelancerName: string
  clientName: string | null
  description: string
  currency: FiatCurrency
  fiatAmount: string
  fxRate: string
  usdMicros: string
  lockedAt: string
  autoConvert: boolean
  status: InvoiceStatus
  dueDate: string | null
}

export interface PaidDetails {
  at: string
  signature: string
  paidSymbol: string
  paidRaw: string
  paidDecimals: number
  receivedRaw: string
  receivedDecimals: number
  receivedSymbol: string
  converted: boolean
}

export interface InvoiceResponse {
  invoice: PublicInvoice
  createdAt: string
  paid: PaidDetails | null
}

export interface HistoryItem {
  id: string
  freelancerName: string
  createdAt: string
  status: InvoiceStatus
  clientName: string | null
  description: string
  currency: FiatCurrency
  fiatAmount: string
  usdMicros: string
  autoConvert: boolean
  paidAt: string | null
  dueDate: string | null
  viewedAt: string | null
}

export interface Holding {
  mint: string
  symbol: string
  image: string | null
  decimals: number
  amountRaw: string
  valueUsd: number
  enough: boolean
}

export interface HoldingsResult {
  holdings: Holding[]
  lowSol: boolean
}

export interface TokenOption {
  mint: string
  symbol: string
  name: string | null
  image: string | null
  priceUsd: string | null
  change24h: number | null
}

export interface SearchToken {
  mint: string
  symbol: string
  name: string | null
  image: string | null
  priceUsd: string
  liquidityUsd: number
}

export interface SafetyCheck {
  id: string
  label: string
  value: string
  detail: string
  level: Level | 'info'
}

export interface SafetyReport {
  level: Level
  title: string
  gtScore: number | null
  checks: SafetyCheck[]
  blocked: string | null
  dataAvailable: boolean
}

export interface LiquidityReport {
  level: Level
  title: string
  detail: string
  reserveUsd: number | null
  volume24hUsd: number | null
  impactPct: number | null
  routeFound: boolean
  blocked: string | null
}

export interface PublicQuote {
  id: string
  mint: string
  symbol: string
  decimals: number
  amountRaw: string
  receiveMint: string
  receiveRaw: string
  receiveDecimals: number
  autoConvert: boolean
  priceUsd: string
  expiresAt: string
  payLink: string
}

export interface QuoteResult {
  token: { mint: string; symbol: string; name: string; image: string | null; decimals: number; priceUsd: string }
  safety: SafetyReport
  liquidity: LiquidityReport
  quote: PublicQuote | null
  blocked: string | null
}

export interface StatusResult {
  status: InvoiceStatus
  paid: PaidDetails | null
}
