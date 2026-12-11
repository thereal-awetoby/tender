import type { FiatCurrency } from './config';
import { ceilDiv, formatUnits, pow10 } from './rate-lock';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatFiat(amount: number | string, currency: FiatCurrency): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export function formatUsdMicros(micros: string | number | bigint): string {
  return formatFiat(formatUnits(BigInt(micros), 6), 'USD');
}

export function formatCompactUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  }).format(value);
}

/** "₦1,512.40 per $1" */
export function formatRate(fiatPerUsd: string, currency: FiatCurrency): string {
  return `${formatFiat(fiatPerUsd, currency)} per $1`;
}

function groupThousands(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Human token amount. Amounts to pay round up at the shown precision, so the screen never
 * shows less than the wallet will be asked to send; balances round down.
 */
export function formatTokenAmount(raw: string | bigint, decimals: number, round: 'up' | 'down' = 'up'): string {
  const v = typeof raw === 'bigint' ? raw : BigInt(raw);
  const base = pow10(decimals);
  const whole = v / base;
  let dp: number;
  if (whole >= BigInt(1000)) dp = 2;
  else if (whole >= BigInt(1)) dp = 4;
  else {
    const frac = (v % base).toString().padStart(decimals, '0');
    const leadingZeros = frac.length - frac.replace(/^0+/, '').length;
    dp = leadingZeros + 4;
  }
  dp = Math.min(dp, decimals);
  const step = pow10(decimals - dp);
  const shown = formatUnits(round === 'up' ? ceilDiv(v, step) : v / step, dp);
  const [int, frac] = shown.split('.');
  return frac ? `${groupThousands(int)}.${frac}` : groupThousands(int);
}

/** Dollar stablecoins read as money (2 decimals); everything else uses formatTokenAmount. */
export function formatTokenDisplay(
  raw: string | bigint,
  decimals: number,
  symbol: string,
  round: 'up' | 'down' = 'up',
): string {
  if (symbol === 'USDC' || symbol === 'USDT') {
    const v = typeof raw === 'bigint' ? raw : BigInt(raw);
    if (round === 'down' && decimals > 2) {
      const [int, frac = ''] = formatUnits(v / pow10(decimals - 2), 2).split('.');
      return `${groupThousands(int)}.${frac.padEnd(2, '0')}`;
    }
    const value = Number(formatUnits(v, decimals));
    return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  }
  return formatTokenAmount(raw, decimals, round);
}

const SUBSCRIPT = '₀₁₂₃₄₅₆₇₈₉';

/** "$142.31", "$0.412", and tiny prices with counted zeros: "$0.0₄213" for $0.0000213. */
export function formatPrice(priceUsd: string | null): string {
  if (priceUsd == null) return '';
  const p = Number(priceUsd);
  if (!Number.isFinite(p) || p <= 0) return '';
  if (p >= 0.995) return formatFiat(p, 'USD');
  if (p >= 0.001) return `$${p.toPrecision(3).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')}`;
  const exp = Math.floor(Math.log10(p));
  let zeros = -exp - 1;
  let digits = String(Math.round(p * 10 ** (2 - exp)));
  if (digits.length > 3) {
    zeros -= 1;
    digits = digits.slice(0, 3);
  }
  const sub = String(zeros)
    .split('')
    .map((d) => SUBSCRIPT[Number(d)])
    .join('');
  return `$0.0${sub}${digits.replace(/0+$/, '') || '0'}`;
}

/** "0.12%", "<0.01%" */
export function formatPercent(pct: number): string {
  if (pct < 0.01) return '<0.01%';
  return `${pct.toFixed(pct < 10 ? 2 : 1)}%`;
}

/** "Ada Okafor Design" -> "AO" */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((w) => w.charAt(0).toUpperCase());
  return letters.join('') || 'T';
}

/** "9 Dec 2026, 14:32 UTC" (same output on server and client). */
export function formatUtc(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm} UTC`;
}

/** "18 Dec 2026" from a YYYY-MM-DD date. */
export function formatDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "04:52" */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Units of a currency per $1, with enough decimals to be useful: "₦1,478.25", "€0.8612". */
export function formatRateValue(fiatPerUsd: string, currency: FiatCurrency): string {
  const n = Number(fiatPerUsd);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: n < 10 ? 4 : 2,
    maximumFractionDigits: n < 10 ? 4 : 2,
  }).format(n);
}

/** "less than 0.1%", "about 2.4%", "about 18%" */
export function formatPct(pct: number): string {
  if (pct < 0.1) return 'less than 0.1%';
  return `about ${pct.toFixed(pct < 10 ? 1 : 0)}%`;
}

export function shortAddress(address: string): string {
  return address.length > 10 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
}

/** Axis label for money: as many decimals as the gap between ticks needs, up to four. */
export function formatAxisMoney(v: number, currency: FiatCurrency, step: number): string {
  const digits = step > 0 ? Math.min(4, Math.max(0, -Math.floor(Math.log10(step) + 1e-9))) : 2;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(v);
}

/** "+1.24%" or "−0.30%" (a true minus sign), for price changes. */
export function formatChange(pct: number): string {
  return `${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%`;
}

/** Money that can be tiny: two decimals from 1 up, otherwise four significant digits ("₦0.03021"). */
export function formatSmallMoney(v: number, currency: FiatCurrency): string {
  const opts: Intl.NumberFormatOptions =
    Math.abs(v) >= 1
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { maximumSignificantDigits: 4 };
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...opts }).format(v);
}
