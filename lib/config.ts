export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");

export function getAppUrl(requestUrl?: string): string {
  if (APP_URL) return APP_URL;
  if (requestUrl) {
    try {
      const u = new URL(requestUrl);
      return u.origin;
    } catch {
      // ignore
    }
  }
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

export const SOLANA_CLUSTER = process.env.NEXT_PUBLIC_SOLANA_CLUSTER || "mainnet-beta";
