/**
 * Lightweight Solana address validation (no @solana/web3.js dependency).
 * Safe to import from client components.
 */
const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isValidPubkey(value: string): boolean {
  if (!value || typeof value !== "string") return false;
  const s = value.trim();
  if (s.length < 32 || s.length > 44) return false;
  return BASE58_RE.test(s);
}
