import { useQueryClient } from '@tanstack/react-query'
import { fromUint8Array, useMobileWallet } from '@wallet-ui/react-native-web3js'
import * as SecureStore from 'expo-secure-store'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, setBearer } from './api'
import { askForNotifications, getPushToken } from './notifications'

const SESSION_KEY = 'tender.session'

interface StoredSession {
  token: string
  wallet: string
  pushToken?: string | null
}

interface SessionState {
  /** The connected wallet, base58. */
  wallet: string | null
  /** Signed in with the connected wallet: invoices, alerts and cancelling work. */
  signedIn: boolean
  /** Payment alerts come through Expo push for this phone. */
  pushEnabled: boolean
  ready: boolean
  connect: () => Promise<string>
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  enableAlerts: () => Promise<'push' | 'local' | 'denied'>
}

const SessionContext = createContext<SessionState | null>(null)

export function useSession(): SessionState {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}

async function save(session: StoredSession | null) {
  if (session) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session))
  else await SecureStore.deleteItemAsync(SESSION_KEY)
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const mobileWallet = useMobileWallet()
  const { account } = mobileWallet
  const queryClient = useQueryClient()
  const [stored, setStored] = useState<StoredSession | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    SecureStore.getItemAsync(SESSION_KEY)
      .then((raw) => setStored(raw ? (JSON.parse(raw) as StoredSession) : null))
      .catch(() => setStored(null))
      .finally(() => setReady(true))
  }, [])

  const wallet = account ? account.address.toBase58() : null
  const signedIn = !!stored && !!wallet && stored.wallet === wallet

  // Only send the session while the signed-in wallet is the connected one. Set during render, not
  // in an effect: screens below start their first requests before a parent's effects run.
  setBearer(signedIn && stored ? stored.token : null)

  const connect = useCallback(async () => {
    const acct = await mobileWallet.connect()
    return acct.address.toBase58()
  }, [mobileWallet])

  const registerPush = useCallback(async (session: StoredSession): Promise<StoredSession> => {
    const pushToken = await getPushToken()
    if (!pushToken) return session
    try {
      await api('/api/push', { body: { token: pushToken } })
      return { ...session, pushToken }
    } catch {
      return session
    }
  }, [])

  const signIn = useCallback(async () => {
    const address = wallet ?? (await connect())
    const challenge = await api<{ message: string; token: string }>('/api/auth/challenge', { body: { wallet: address } })
    const signed = await mobileWallet.signMessages(new TextEncoder().encode(challenge.message))
    // Wallets return the message with the 64-byte Ed25519 signature appended (or the signature alone).
    const signature = fromUint8Array(signed.slice(signed.length - 64))
    const result = await api<{ wallet: string; token: string }>('/api/auth/verify', {
      body: { token: challenge.token, signature, client: 'app' },
    })
    let session: StoredSession = { token: result.token, wallet: result.wallet }
    setBearer(session.token)
    if (await askForNotifications()) session = await registerPush(session)
    await save(session)
    setStored(session)
    await queryClient.invalidateQueries({ queryKey: ['my-invoices'] })
  }, [wallet, connect, mobileWallet, registerPush, queryClient])

  const enableAlerts = useCallback(async () => {
    if (!(await askForNotifications())) return 'denied' as const
    if (!stored || !signedIn) return 'local' as const
    const next = await registerPush(stored)
    await save(next)
    setStored(next)
    return next.pushToken ? ('push' as const) : ('local' as const)
  }, [stored, signedIn, registerPush])

  const signOut = useCallback(async () => {
    if (stored?.pushToken && signedIn) {
      await api('/api/push', { method: 'DELETE', body: { token: stored.pushToken } }).catch(() => null)
    }
    setBearer(null)
    await save(null).catch(() => null)
    setStored(null)
    queryClient.removeQueries({ queryKey: ['my-invoices'] })
    await mobileWallet.disconnect().catch(() => null)
  }, [stored, signedIn, mobileWallet, queryClient])

  const value = useMemo<SessionState>(
    () => ({
      wallet,
      signedIn,
      pushEnabled: signedIn && !!stored?.pushToken,
      ready,
      connect,
      signIn,
      signOut,
      enableAlerts,
    }),
    [wallet, signedIn, stored, ready, connect, signIn, signOut, enableAlerts],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
