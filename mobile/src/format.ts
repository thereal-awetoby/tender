import { FIAT_SYMBOLS, type FiatCurrency } from './config'
import type { InvoiceStatus } from './types'

function groupThousands(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** "₦250,000.00". Works on decimal strings, so nothing is lost to floating point. */
export function formatFiat(amount: string | number, currency: FiatCurrency): string {
  const [whole, frac = ''] = String(amount).split('.')
  return `${FIAT_SYMBOLS[currency] ?? ''}${groupThousands(whole.replace(/^0+(?=\d)/, '') || '0')}.${(frac + '00').slice(0, 2)}`
}

/** "$1,234.56" from micro-dollars, rounded half up to cents. */
export function formatUsdMicros(micros: string): string {
  let v = BigInt(micros)
  const neg = v < BigInt(0)
  if (neg) v = -v
  const cents = (v + BigInt(5000)) / BigInt(10000)
  const whole = (cents / BigInt(100)).toString()
  const frac = (cents % BigInt(100)).toString().padStart(2, '0')
  return `${neg ? '-' : ''}$${groupThousands(whole)}.${frac}`
}

/** "$1,234.56", or "<$0.01" for dust. */
export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return '$0.00'
  if (value > 0 && value < 0.01) return '<$0.01'
  const [whole, frac] = value.toFixed(2).split('.')
  return `$${groupThousands(whole)}.${frac}`
}

/** Token amount from base units: up to 6 decimals, trailing zeros dropped, "1,234.5". */
export function formatTokenAmount(raw: string, decimals: number, maxDecimals = 6): string {
  const v = BigInt(raw)
  const base = BigInt(10) ** BigInt(decimals)
  const whole = v / base
  let frac = (v % base).toString().padStart(decimals, '0').slice(0, Math.min(decimals, maxDecimals))
  frac = frac.replace(/0+$/, '')
  if (whole === BigInt(0) && frac === '' && v > BigInt(0)) {
    // Too small to show at this precision: show the first significant digits instead.
    const full = (v % base).toString().padStart(decimals, '0')
    const firstDigit = full.search(/[1-9]/)
    return `0.${full.slice(0, firstDigit + 2).replace(/0+$/, '')}`
  }
  return frac ? `${groupThousands(whole.toString())}.${frac}` : groupThousands(whole.toString())
}

export function formatPrice(priceUsd: string | null): string {
  if (priceUsd == null) return ''
  const p = Number(priceUsd)
  if (!Number.isFinite(p) || p <= 0) return ''
  if (p >= 1) return formatUsd(p)
  // Three significant digits below a cent, never scientific notation.
  const digits = p >= 0.01 ? 4 : Math.min(12, -Math.floor(Math.log10(p)) + 2)
  let s = p.toFixed(digits).replace(/0+$/, '')
  if (/\.\d$/.test(s)) s += '0'
  return `$${s}`
}

export function shortAddress(address: string): string {
  return address.length > 10 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "11 Dec 2026" from an ISO time or a YYYY-MM-DD day. */
export function formatDate(value: string): string {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value)
  const d = new Date(day ? `${value}T00:00:00Z` : value)
  if (Number.isNaN(d.getTime())) return value
  return day
    ? `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
    : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** "4:59" */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export type StatusTone = 'done' | 'open' | 'attention' | 'muted'

/** The status word for an invoice and how loud it should be. Today is passed in for testing. */
export function invoiceStatus(
  status: InvoiceStatus,
  dueDate: string | null,
  today: string = new Date().toISOString().slice(0, 10),
): { label: string; tone: StatusTone } {
  if (status === 'paid') return { label: 'Paid', tone: 'done' }
  if (status === 'cancelled') return { label: 'Cancelled', tone: 'muted' }
  if (!dueDate) return { label: 'Due on receipt', tone: 'open' }
  const days = Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
  if (days < 0) return { label: days === -1 ? 'Overdue by 1 day' : `Overdue by ${-days} days`, tone: 'attention' }
  if (days === 0) return { label: 'Due today', tone: 'attention' }
  return { label: days === 1 ? 'Due tomorrow' : `Due in ${days} days`, tone: 'open' }
}

/**
 * Keeps only digits and one dot with up to two decimals, for the amount field. A comma is the
 * decimal mark on some keyboards, except in pasted amounts like "1,250.50" or "250,000", where
 * commas group thousands.
 */
export function cleanAmountInput(text: string, maxDecimals = 2): string {
  const t = text.trim()
  const thousands = /\d,\d{3}(?!\d)/.test(t) && (t.includes('.') || /^\d{1,3}(,\d{3})+$/.test(t))
  const s = (thousands ? t.replace(/,/g, '') : t.replace(/,/g, '.')).replace(/[^\d.]/g, '')
  const [whole, ...rest] = s.split('.')
  if (rest.length === 0) return whole.slice(0, 12)
  return `${whole.slice(0, 12)}.${rest.join('').slice(0, maxDecimals)}`
}

/**
 * Reads a large amount field that shows grouping commas and a currency symbol.
 * A comma typed last is the keyboard's decimal key in some languages, so it counts as the point.
 */
export function typeAmount(text: string, maxDecimals = 2): string {
  let t = text.replace(/[^\d.,]/g, '')
  if (t.endsWith(',') && !t.includes('.')) t = `${t.slice(0, -1)}.`
  t = t.replace(/,/g, '')
  const [whole, ...rest] = t.split('.')
  const w = whole.replace(/^0+(?=\d)/, '').slice(0, 12)
  if (rest.length === 0) return w
  return `${w || '0'}.${rest.join('').slice(0, maxDecimals)}`
}

/** An amount being typed, with grouping commas: "5000.5" shows as "5,000.5". */
export function formatAmountInput(amount: string): string {
  if (!amount) return ''
  const [whole, frac] = amount.split('.')
  return `${groupThousands(whole || '0')}${frac !== undefined ? `.${frac}` : ''}`
}
