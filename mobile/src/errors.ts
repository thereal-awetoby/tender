import { ApiError } from './api'

/** A sentence a person can act on, from whatever the wallet, the network or the API threw. */
export function friendlyError(error: unknown): string {
  if (error instanceof ApiError) return error.message

  const code = (error as { code?: unknown } | null)?.code
  switch (code) {
    case 'ERROR_WALLET_NOT_FOUND':
      return 'No Solana wallet app was found on this phone. Install Seed Vault Wallet, Phantom or Solflare and try again.'
    case 'ERROR_SESSION_CLOSED':
    case 'ERROR_SESSION_TIMEOUT':
    case 'ERROR_ASSOCIATION_CANCELLED':
      return 'The wallet closed before it finished. Try again.'
    case -1:
      return 'The wallet did not approve the connection.'
    case -3:
      return 'You declined in the wallet. Nothing was sent.'
    case -4:
      return 'The wallet could not send the payment. Check your balance and try again.'
  }

  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  if (/declin|reject|cancel/i.test(message)) return 'You declined in the wallet. Nothing was sent.'
  return message || 'Something went wrong. Try again.'
}

/** True when the person backed out in the wallet, which needs no alarm. */
export function isDeclined(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  if (code === -3 || code === -1 || code === 'ERROR_ASSOCIATION_CANCELLED') return true
  const message = error instanceof Error ? error.message : ''
  return /declin|reject|cancel/i.test(message)
}
