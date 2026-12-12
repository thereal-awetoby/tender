/** The Tender backend. Release builds get it from eas.json; the default is the live site. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'https://awetoby.asgaya.org/tender').replace(/\/+$/, '')

/** Public mainnet RPC, used only for light reads: the current slot, .skr names and the Genesis Token check. */
export const RPC_URL = 'https://api.mainnet-beta.solana.com'

export const CHAIN = 'solana:mainnet'

/** How the app introduces itself to the wallet. The icon path is relative to the uri. */
// The wallet resolves the icon against this address, so it ends in a slash to keep the site's path.
export const APP_IDENTITY = { name: 'Tender', uri: `${API_URL}/`, icon: 'icon-192.png' }

export const FIAT_CURRENCIES = ['USD', 'NGN', 'EUR', 'GBP'] as const
export type FiatCurrency = (typeof FIAT_CURRENCIES)[number]
export const FIAT_SYMBOLS: Record<FiatCurrency, string> = { USD: '$', NGN: '₦', EUR: '€', GBP: '£' }

export const DUE_OPTIONS = [
  { days: 0, label: 'On receipt' },
  { days: 7, label: '7 days' },
  { days: 14, label: '14 days' },
  { days: 30, label: '30 days' },
]

export const payLink = (id: string) => `${API_URL}/pay/${id}`
export const explorerTx = (signature: string) => `https://solscan.io/tx/${signature}`

/** Where the app remembers the freelancer's name and currency between invoices. */
export const NAME_KEY = 'tender.name'
