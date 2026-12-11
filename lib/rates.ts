import { FIAT_CURRENCIES, type FiatCurrency } from './config';

/** One reading on a price line: time in ms, value in the quote currency. */
export interface RatePoint {
  t: number;
  v: number;
}

/** One point per UTC day, keeping the latest reading of each day, oldest first. */
export function dailyPoints(raw: readonly (readonly number[])[]): RatePoint[] {
  const byDay = new Map<number, RatePoint>();
  for (const row of raw) {
    const [t, v] = row;
    if (!Number.isFinite(t) || !Number.isFinite(v) || t <= 0 || v <= 0) continue;
    const day = Math.floor(t / 86_400_000);
    const prev = byDay.get(day);
    if (!prev || t >= prev.t) byDay.set(day, { t, v });
  }
  return Array.from(byDay.values()).sort((a, b) => a.t - b.t);
}

export interface RateStats {
  first: number;
  last: number;
  /** Change from the first to the last point, in percent. */
  changePct: number;
  min: number;
  max: number;
}

export function rateStats(points: readonly RatePoint[]): RateStats | null {
  if (points.length === 0) return null;
  const values = points.map((p) => p.v);
  const first = values[0];
  const last = values[values.length - 1];
  return {
    first,
    last,
    changePct: ((last - first) / first) * 100,
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

/** 1, 2 or 5 times a power of ten: the smallest such step at or above `raw`. */
function niceStep(raw: number): number {
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 5, 10]) {
    if (m * power >= raw - power * 1e-9) return m * power;
  }
  return 10 * power;
}

/**
 * Evenly spaced axis values that cover min..max on a line chart, which needn't start at zero.
 * Three to six ticks, each a round number.
 */
export function lineTicks(min: number, max: number, target = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  let lo = Math.min(min, max);
  let hi = Math.max(min, max);
  if (hi - lo < Math.abs(hi) * 1e-6 || hi === lo) {
    const pad = Math.abs(hi) * 0.01 || 1;
    lo -= pad;
    hi += pad;
  }
  const step = niceStep((hi - lo) / target);
  const start = Math.floor(lo / step + 1e-9) * step;
  const end = Math.ceil(hi / step - 1e-9) * step;
  const out: number[] = [];
  const digits = Math.max(0, -Math.floor(Math.log10(step)));
  for (let v = start; v <= end + step / 2; v += step) out.push(Number(v.toFixed(digits)));
  return out;
}

/** What the calculator converts between: a fiat currency or a Solana token. */
export type Unit = { kind: 'fiat'; code: FiatCurrency } | { kind: 'token'; mint: string; symbol: string; priceUsd: string };

/** US dollars for `amount` of a unit. Null when the unit has no usable price. */
export function toUsd(amount: number, unit: Unit, perUsd: Record<FiatCurrency, string>): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (unit.kind === 'fiat') {
    const rate = Number(perUsd[unit.code]);
    return rate > 0 ? amount / rate : null;
  }
  const price = Number(unit.priceUsd);
  return price > 0 ? amount * price : null;
}

/** `usd` US dollars expressed in a unit. */
export function fromUsd(usd: number, unit: Unit, perUsd: Record<FiatCurrency, string>): number | null {
  if (!Number.isFinite(usd) || usd < 0) return null;
  if (unit.kind === 'fiat') {
    const rate = Number(perUsd[unit.code]);
    return rate > 0 ? usd * rate : null;
  }
  const price = Number(unit.priceUsd);
  return price > 0 ? usd / price : null;
}

/** Token quantities for reading, not for paying: whole numbers when large, four significant digits when small. */
export function formatQty(n: number): string {
  if (!Number.isFinite(n)) return '–';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  const opts: Intl.NumberFormatOptions =
    abs >= 100_000
      ? { maximumFractionDigits: 0 }
      : abs >= 100
        ? { maximumFractionDigits: 2 }
        : abs >= 1
          ? { maximumFractionDigits: 4 }
          : { maximumSignificantDigits: 4 };
  return new Intl.NumberFormat('en-US', opts).format(n);
}

/** An amount typed in the calculator: digits with an optional decimal point. Commas and spaces are ignored. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[,\s]/g, '');
  if (!/^\d*\.?\d*$/.test(clean) || clean === '' || clean === '.') return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

export function isFiat(code: string): code is FiatCurrency {
  return (FIAT_CURRENCIES as readonly string[]).includes(code);
}
