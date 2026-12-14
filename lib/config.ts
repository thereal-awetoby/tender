export const SOL_MINT = 'So11111111111111111111111111111111111111112';
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
export const USDC_DECIMALS = 6;

export const FIAT_CURRENCIES = ['USD', 'NGN', 'EUR', 'GBP'] as const;
export type FiatCurrency = (typeof FIAT_CURRENCIES)[number];
export const FIAT_SYMBOLS: Record<FiatCurrency, string> = { USD: '$', NGN: '₦', EUR: '€', GBP: '£' };
export const FIAT_NAMES: Record<FiatCurrency, string> = {
  USD: 'US dollar',
  NGN: 'Nigerian naira',
  EUR: 'Euro',
  GBP: 'British pound',
};

/** When an invoice can be due, in days from creation. 0 means on receipt. */
export const DUE_OPTIONS = [
  { days: 0, label: 'On receipt' },
  { days: 7, label: '7 days' },
  { days: 14, label: '14 days' },
  { days: 30, label: '30 days' },
];

/** How long a token amount stays locked after the client picks a token. */
export const QUOTE_TTL_SECONDS = 300;

/** Slippage allowed on the Jupiter swap when auto-convert is on. */
export const SLIPPAGE_BPS = 50;

/**
 * Auto-convert only: the swap must still cover the invoice if the token moves this much
 * against us inside the 5-minute lock. Anything left over goes back to the payer as USDC.
 */
export const MOVE_BUFFER_BPS = 100;

/** Smallest invoice we accept, in micro-dollars ($0.10). */
export const MIN_USD_MICROS = BigInt(100_000);

/** Public HTTPS origin. Wallets fetch Solana Pay requests from it, so localhost only works for the in-page button. */
export const APP_URL = (
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000')
).replace(/\/$/, '');

/**
 * The path the site is served under, like /tender, taken from NEXT_PUBLIC_APP_URL. Empty at a domain's root.
 * next.config.mjs sets the same basePath; links and fetches that don't go through Next's router add it themselves.
 */
export const BASE_PATH = (() => {
  try {
    return new URL(APP_URL).pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
})();

/**
 * Where the Android app (APK) downloads from: the tender.apk file on the repository's latest GitHub release,
 * unless NEXT_PUBLIC_APK_URL points somewhere else.
 */
export const APK_URL: string | null =
  process.env.NEXT_PUBLIC_APK_URL?.trim() || 'https://github.com/thereal-awetoby/tender/releases/latest/download/tender.apk';

/** The Android app's package name, used to open payment links in the app. */
export const ANDROID_PACKAGE = 'org.asgaya.tender';

export const CURATED_TOKENS: { mint: string; symbol: string }[] = [
  { mint: SOL_MINT, symbol: 'SOL' },
  { mint: USDC_MINT, symbol: 'USDC' },
  { mint: USDT_MINT, symbol: 'USDT' },
  { mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', symbol: 'JUP' },
  { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK' },
  { mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', symbol: 'WIF' },
  { mint: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', symbol: 'JTO' },
  { mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', symbol: 'PYTH' },
];

/** Regulated stablecoins whose issuers keep mint and freeze authority by design. */
export const STABLECOIN_ISSUERS: Record<string, string> = {
  [USDC_MINT]: 'Circle',
  [USDT_MINT]: 'Tether',
};

/**
 * Places that turn USDC on Solana into money in a bank account. Tender links to them and
 * holds nothing itself; each sets its own rate and fees.
 */
export const OFF_RAMPS: { NGN: OffRamp[]; OTHER: OffRamp[] } = {
  NGN: [
    { name: 'PAJ Cash', note: 'Built on Solana. Pays Solana tokens out to Nigerian bank accounts.', url: 'https://paj.cash' },
    { name: 'Bitget Wallet', note: 'Bank Transfer sends USDC on Solana to Nigerian banks.', url: 'https://web3.bitget.com' },
  ],
  OTHER: [
    { name: 'Kraken', note: 'Takes USDC on Solana. Sell it, then withdraw to your bank.', url: 'https://www.kraken.com' },
    { name: 'Coinbase', note: 'Takes USDC on Solana. Sell it, then withdraw to your bank.', url: 'https://www.coinbase.com' },
  ],
};

export interface OffRamp {
  name: string;
  note: string;
  url: string;
}
