/**
 * Money math. usd_micros (bigint) is the source of truth for every invoice value.
 * All conversions use integer arithmetic — no floating point in money paths.
 */

export const USD_MICROS_PER_USD = 1_000_000n;
const RATE_SCALE = 1_000_000_000_000n; // 10^12
const PRICE_SCALE = 1_000_000_000_000n; // 10^12

/** Normalize a number/string to a plain decimal string (no scientific notation). */
export function toPlainDecimal(value: string | number): string {
  const s = typeof value === "number" ? value.toString() : value.trim();
  if (!s) throw new Error("Empty number");
  // scientific notation
  const sci = s.match(/^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (sci) {
    const sign = sci[1] === "-" ? "-" : "";
    const digits = sci[2] + (sci[3] ?? "");
    const exp = parseInt(sci[4], 10) - (sci[3]?.length ?? 0);
    if (exp >= 0) return sign + digits + "0".repeat(exp);
    const pos = digits.length + exp; // exp is negative
    if (pos > 0) return sign + digits.slice(0, pos) + "." + digits.slice(pos);
    return sign + "0." + "0".repeat(-pos) + digits;
  }
  if (!/^[+-]?(\d+)(\.\d+)?$/.test(s)) throw new Error(`Invalid decimal: ${value}`);
  return s;
}

/**
 * Parse a decimal string/number into a bigint scaled by 10^decimals.
 * Rounds half-up on digits beyond `decimals`.
 */
export function parseDecimal(value: string | number, decimals: number): bigint {
  const plain = toPlainDecimal(value);
  const negative = plain.startsWith("-");
  const abs = negative ? plain.slice(1) : plain;
  const [whole, frac = ""] = abs.split(".");
  const fracPadded = (frac + "0".repeat(decimals + 1)).slice(0, decimals + 1);
  const kept = fracPadded.slice(0, decimals);
  const roundDigit = fracPadded[decimals] ?? "0";
  let result = BigInt((whole || "0") + kept);
  if (roundDigit >= "5") result += 1n;
  return negative ? -result : result;
}

/** Format a scaled bigint to a plain decimal string (full precision). */
export function formatUnits(raw: bigint, decimals: number): string {
  const negative = raw < 0n;
  const abs = negative ? -raw : raw;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${frac}`;
}

/** Trim trailing zeros after the decimal point, keeping at least minFrac digits. */
export function trimDecimals(s: string, minFrac = 0): string {
  if (!s.includes(".")) return minFrac > 0 ? s + "." + "0".repeat(minFrac) : s;
  let [w, f] = s.split(".");
  while (f.length > minFrac && f.endsWith("0")) f = f.slice(0, -1);
  return f.length > 0 ? `${w}.${f}` : w;
}

/**
 * Convert a fiat amount to USD micros.
 * @param fiatAmount  human amount, e.g. "50000" or "150.50"
 * @param fiatPerUsd  fiat units per 1 USD, e.g. "1600.50" for NGN
 */
export function fiatToUsdMicros(fiatAmount: string, fiatPerUsd: string): bigint {
  const fiatScaled = parseDecimal(fiatAmount, 6); // fiat * 10^6
  const rateScaled = parseDecimal(fiatPerUsd, 12); // fiat_per_usd * 10^12
  if (rateScaled <= 0n) throw new Error("FX rate must be positive");
  if (fiatScaled < 0n) throw new Error("Amount must not be negative");
  // usd_micros = fiatAmount / fiatPerUsd * 1_000_000
  //            = (fiatScaled/10^6) / (rateScaled/10^12) * 10^6
  //            = fiatScaled * 10^12 / rateScaled
  return (fiatScaled * RATE_SCALE + rateScaled / 2n) / rateScaled;
}

/**
 * Convert USD micros to token raw base units (rounded UP so the freelancer is never shorted).
 */
export function usdMicrosToTokenRaw(
  usdMicros: bigint,
  priceUsd: string | number,
  decimals: number,
): bigint {
  const priceScaled = parseDecimal(priceUsd, 12); // USD per token * 10^12
  if (priceScaled <= 0n) throw new Error("Token price must be positive");
  if (usdMicros <= 0n) return 0n;
  const tokenBase = 10n ** BigInt(decimals);
  // token_raw = (usdMicros / 10^6) / (priceScaled / 10^12) * 10^decimals
  //           = usdMicros * 10^decimals * 10^12 / (priceScaled * 10^6)
  const numerator = usdMicros * tokenBase * PRICE_SCALE;
  const denom = priceScaled * USD_MICROS_PER_USD;
  return (numerator + denom - 1n) / denom; // ceil
}

/** Format a raw token amount for human display (up to maxFrac digits, rounded). */
export function formatTokenAmount(raw: bigint, decimals: number, maxFrac = 6): string {
  if (decimals === 0) return raw.toString();
  const safeMax = Math.max(0, Math.min(maxFrac, decimals));
  const factor = 10n ** BigInt(decimals - safeMax);
  const rounded = (raw + factor / 2n) / factor; // round half up for display
  return trimDecimals(formatUnits(rounded, safeMax), 0);
}

/** Format USD micros as a dollar string, e.g. "50.00". */
export function formatUsd(micros: bigint): string {
  const sign = micros < 0n ? "-" : "";
  const abs = micros < 0n ? -micros : micros;
  const cents = (abs + 5000n) / 10000n; // round to nearest cent
  return sign + trimDecimals(formatUnits(cents, 2), 2);
}

/** Format a fiat amount for display with currency symbol/code. */
export function formatFiat(amount: string | number, currency: string): string {
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(n)) return `${amount} ${currency}`;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

/** 1% = 100 bps. */
export function pctToBps(pct: string | number): number {
  const n = typeof pct === "string" ? parseFloat(pct) : pct;
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100 * 100) / 100;
}

/**
 * Execution loss in bps: how much worse the actual output is vs the spot-expected output.
 * Returns 0 when actual >= expected.
 */
export function executionLossBps(expectedOutRaw: bigint, actualOutRaw: bigint): number {
  if (expectedOutRaw <= 0n) return 0;
  if (actualOutRaw >= expectedOutRaw) return 0;
  const loss = ((expectedOutRaw - actualOutRaw) * 10_000n) / expectedOutRaw;
  return Number(loss);
}

/** Format bps as "42 bps (0.42%)". */
export function formatBps(bps: number): string {
  const pct = (bps / 100).toFixed(2);
  return `${bps.toFixed(0)} bps (${pct}%)`;
}
