import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MobileWalletProvider } from '@wallet-ui/react-native-web3js'
import * as Notifications from 'expo-notifications'
import { DarkTheme, router, Stack, ThemeProvider, usePathname } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { APP_IDENTITY, CHAIN, RPC_URL } from '../src/config'
import { bump } from '../src/haptics'
import { routeFromUrl } from '../src/links'
import { setupNotificationChannel } from '../src/notifications'
import { SessionProvider } from '../src/session'
import { useShake } from '../src/shake'
import { colors } from '../src/theme'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000 } },
})

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.line,
    primary: colors.accent,
  },
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <MobileWalletProvider chain={CHAIN} endpoint={RPC_URL} identity={APP_IDENTITY}>
        <SessionProvider>
          <ThemeProvider value={navigationTheme}>
            <StatusBar style="light" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.bg },
                animation: 'slide_from_right',
              }}
            />
            <ShakeToScan />
            <NotificationTaps />
          </ThemeProvider>
        </SessionProvider>
      </MobileWalletProvider>
    </QueryClientProvider>
  )
}

/** Shake the phone on any screen to open the scanner. */
function ShakeToScan() {
  const pathname = usePathname()
  const [active, setActive] = useState(AppState.currentState === 'active')
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'))
    return () => sub.remove()
  }, [])
  useShake(() => {
    bump()
    router.push('/scan')
  }, active && pathname !== '/scan')
  return null
}

/** A tapped payment alert opens the invoice it is about. */
function NotificationTaps() {
  const response = Notifications.useLastNotificationResponse()
  const handled = useRef(new Set<string>())

  useEffect(() => {
    void setupNotificationChannel()
  }, [])

  useEffect(() => {
    if (!response) return
    const key = `${response.notification.request.identifier}:${response.actionIdentifier}`
    if (handled.current.has(key)) return
    handled.current.add(key)
    const url = (response.notification.request.content.data as { url?: unknown } | null)?.url
    const route = typeof url === 'string' ? routeFromUrl(url) : null
    if (!route) return
    // Let the navigator finish mounting on a cold start.
    const id = setTimeout(() => router.push(route), 300)
    return () => clearTimeout(id)
  }, [response])

  return null
}
