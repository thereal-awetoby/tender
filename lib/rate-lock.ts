/**
 * Rate-lock math. Everything here works on integers (bigint) so locked values never drift
 * through floating point. Used on the server to lock values and on the client to display them.
 *
 * Units:
 * - usdMicros: US dollars x 10^6 (same scale as USDC base units)
 * - raw token amounts: the token's smallest unit (lamports for SOL)
 */

const ZERO = BigInt(0);
const ONE = BigInt(1);
const TWO = BigInt(2);
const TEN = BigInt(10);
const BPS = BigInt(10_000);

export function pow10(n: number): bigint {
  let r = ONE;
  for (let i = 0; i < n; i++) r *= TEN;
  return r;
}

/** a / b rounded up. Both must be positive. */
export function ceilDiv(a: bigint, b: bigint): bigint {
  if (b <= ZERO) throw new Error('Division by a non-positive number');
  return (a + b - ONE) / b;
}

/**
 * Parse a non-negative decimal (plain or exponent notation, e.g. "0.00002", "1.5e-7")
 * into an integer scaled by 10^decimals. Digits past `decimals` are rounded half up.
 */
export function parseUnits(value: string | number, decimals: number): bigint {
  const str = String(value).trim();
  const m = /^(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(str);
  if (!m || (m[1] === '' && (m[2] ?? '') === '')) throw new Error(`Invalid number: ${str}`);
  const intPart = m[1];
  const fracPart = m[2] ?? '';
  const exp = m[3] ? parseInt(m[3], 10) : 0;
  const digits = BigInt((intPart + fracPart).replace(/^0+(?=\d)/, '') || '0');
  // value = digits x 10^(exp - fracPart.length); scaled = value x 10^decimals
  const shift = exp - fracPart.length + decimals;
  if (shift >= 0) return digits * pow10(shift);
  const div = pow10(-shift);
  const q = digits / div;
  const r = digits % div;
  return r * TWO >= div ? q + ONE : q;
}

/** Integer scaled by 10^decimals back to an exact decimal string, trailing zeros trimmed. */
export function formatUnits(raw: bigint, decimals: number): string {
  const negative = raw < ZERO;
  const v = negative ? -raw : raw;
  const base = pow10(decimals);
  let s = (v / base).toString();
  if (decimals > 0) {
    const frac = (v % base).toString().padStart(decimals, '0').replace(/0+$/, '');
    if (frac) s += `.${frac}`;
  }
  return negative ? `-${s}` : s;
}

/**
 * Lock a fiat amount as US dollars. `fiatPerUsd` is how many units of the fiat buy $1
 * ("1" for USD). Rounded half up to the micro-dollar.
 */
export function usdMicrosFromFiat(fiatAmount: string, fiatPerUsd: string): bigint {
  const amount = parseUnits(fiatAmount, 6); // fiat x 10^6
  const rate = parseUnits(fiatPerUsd, 12); // fiat per USD x 10^12
  if (rate <= ZERO) throw new Error('Invalid exchange rate');
  const num = amount * pow10(12);
  return (num * TWO + rate) / (rate * TWO);
}

/**
 * Token amount (smallest units) worth `usdMicros` at `priceUsd` per whole token.
 * Rounded up so the freelancer is never short.
 */
export function tokenAmountForUsd(usdMicros: bigint, priceUsd: string, decimals: number): bigint {
  const price = parseUnits(priceUsd, 18); // USD x 10^18 per whole token
  if (price <= ZERO) throw new Error('Token has no usable price');
  // raw = usd x 10^decimals / price = usdMicros x 10^decimals x 10^18 / (10^6 x price)
  return ceilDiv(usdMicros * pow10(decimals) * pow10(12), price);
}

/** amount x (1 + bps/10000), rounded up. */
export function addBps(amount: bigint, bps: number): bigint {
  return ceilDiv(amount * (BPS + BigInt(bps)), BPS);
}

/** USD value (as a float, for display and risk checks only) of a raw token amount. */
export function usdValueOf(raw: bigint, decimals: number, priceUsd: string): number {
  return Number(formatUnits(raw, decimals)) * Number(priceUsd);
}
