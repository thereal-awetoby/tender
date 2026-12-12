import { FIAT_CURRENCIES, type FiatCurrency } from './config'
import { formatFiat } from './format'
import type { TokenOption } from './types'

export interface FiatRates {
  /** Units of each currency per 1 USD, as decimal strings. */
  perUsd: Record<FiatCurrency, string>
  fetchedAt: string
}

export type Unit = { kind: 'fiat'; code: FiatCurrency } | { kind: 'token'; token: TokenOption }

/** US dollars for `amount` of a unit, or null when the unit has no usable price. */
export function toUsd(amount: number, unit: Unit, rates: FiatRates): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null
  if (unit.kind === 'fiat') {
    const rate = Number(rates.perUsd[unit.code])
    return rate > 0 ? amount / rate : null
  }
  const price = Number(unit.token.priceUsd)
  return price > 0 ? amount * price : null
}

/** How much of a unit `usd` buys, or null when the unit has no usable price. */
export function fromUsd(usd: number, unit: Unit, rates: FiatRates): number | null {
  if (!Number.isFinite(usd) || usd < 0) return null
  if (unit.kind === 'fiat') {
    const rate = Number(rates.perUsd[unit.code])
    return rate > 0 ? usd * rate : null
  }
  const price = Number(unit.token.priceUsd)
  return price > 0 ? usd / price : null
}

export function formatMoney(value: number, currency: FiatCurrency): string {
  return formatFiat(value.toFixed(2), currency)
}

/** Token quantities: four decimals from 1 up, six significant digits below. */
export function formatQuantity(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  if (value >= 1) {
    const [whole, frac] = value.toFixed(4).split('.')
    const trimmed = frac.replace(/0+$/, '')
    return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${trimmed ? `.${trimmed}` : ''}`
  }
  const digits = Math.min(12, -Math.floor(Math.log10(value)) + 5)
  return value.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '')
}

/** "1 USD = ₦1,612.40" lines for the other currencies. */
export function crossRates(rates: FiatRates): { code: FiatCurrency; perUsd: string }[] {
  return FIAT_CURRENCIES.filter((c) => c !== 'USD').map((code) => ({
    code,
    perUsd: formatMoney(Number(rates.perUsd[code]), code),
  }))
}
