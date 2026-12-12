import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { checkUpdates, getCuratedTokens, getMyInvoices, refreshPayments } from '../src/api'
import { totals } from '../src/clients'
import { Icon, Mark, type IconName } from '../src/components/Icon'
import { InvoiceRow, listStyle } from '../src/components/InvoiceRow'
import { TokenAvatar } from '../src/components/TokenAvatar'
import { Button, Card, CoinGeckoCredit, Label, Loading, Notice, Screen, Segmented, Txt } from '../src/components/ui'
import { friendlyError, isDeclined } from '../src/errors'
import { formatFiat, formatPrice, formatUsdMicros, shortAddress } from '../src/format'
import { success, tap } from '../src/haptics'
import { usePolling } from '../src/hooks'
import { notifyNow } from '../src/notifications'
import { useGenesisToken, useSkrName } from '../src/seeker'
import { useSession } from '../src/session'
import { colors, radius } from '../src/theme'
import type { HistoryItem } from '../src/types'

type Filter = 'all' | 'open' | 'paid'

export default function Home() {
  const { ready, wallet } = useSession()
  if (!ready) {
    return (
      <Screen>
        <Loading />
      </Screen>
    )
  }
  return wallet ? <Dashboard wallet={wallet} /> : <Welcome />
}

function Welcome() {
  const { connect } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onConnect() {
    setBusy(true)
    setError(null)
    try {
      await connect()
      success()
    } catch (e) {
      if (!isDeclined(e)) setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen
      footer={
        <>
          <Button title="Connect wallet" icon="wallet" loading={busy} onPress={onConnect} />
          <View style={styles.pair}>
            <Button title="Scan to pay" icon="scan" variant="secondary" onPress={() => router.push('/scan')} style={styles.half} />
            <Button title="Rates" icon="swap" variant="secondary" onPress={() => router.push('/rates')} style={styles.half} />
          </View>
        </>
      }
    >
      <View style={styles.brand}>
        <Mark size={30} />
        <Text style={styles.wordmark}>tender</Text>
      </View>

      <View style={styles.hero}>
        <Txt variant="display">Invoice in your currency.</Txt>
        <Txt variant="display" style={{ color: colors.text3 }}>
          Get paid in any token.
        </Txt>
      </View>

      <Txt>
        Bill in USD, NGN, EUR or GBP. Your client pays with SOL, USDC or any Solana token, and the value you invoiced is
        locked from the start.
      </Txt>

      <View style={styles.points}>
        <Label>The invoice value is locked in dollars when you create it</Label>
        <Label>Every token is checked and priced with CoinGecko data before anyone pays</Label>
        <Label>Shake your phone on any screen to scan a payment code</Label>
      </View>

      <Prices />

      {error ? <Notice strong>{error}</Notice> : null}
      <CoinGeckoCredit />
    </Screen>
  )
}

/** Prices of the tokens clients pay with most, before anyone connects. Tapping one opens the converter. */
function Prices() {
  const q = useQuery({ queryKey: ['curated-tokens'], queryFn: getCuratedTokens, staleTime: 60_000, refetchInterval: 60_000 })
  const tokens = (q.data?.tokens ?? []).filter((t) => t.priceUsd != null).slice(0, 5)
  if (tokens.length === 0) return null
  return (
    <View style={styles.prices}>
      <Txt variant="label">Token prices</Txt>
      <View style={listStyle}>
        {tokens.map((t, i) => (
          <Pressable
            key={t.mint}
            accessibilityRole="button"
            accessibilityLabel={`${t.symbol}, ${formatPrice(t.priceUsd)}. Open rates`}
            onPress={() => {
              tap()
              router.push('/rates')
            }}
            style={({ pressed }) => [styles.priceRow, i > 0 && styles.priceRowLine, pressed && { backgroundColor: colors.fill2 }]}
          >
            <TokenAvatar uri={t.image} symbol={t.symbol} size={28} />
            <Text style={styles.priceSymbol}>{t.symbol}</Text>
            {t.change24h != null ? (
              <Text style={styles.priceChange}>{`${t.change24h >= 0 ? '+' : ''}${t.change24h.toFixed(1)}%`}</Text>
            ) : null}
            <Text style={styles.priceValue}>{formatPrice(t.priceUsd)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

function Dashboard({ wallet }: { wallet: string }) {
  const { signedIn, signIn, pushEnabled } = useSession()
  const skr = useSkrName(wallet)
  const genesis = useGenesisToken(wallet)
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')

  const invoicesQ = useQuery({
    queryKey: ['my-invoices', wallet],
    queryFn: getMyInvoices,
    enabled: signedIn,
  })
  const invoices = useMemo(() => invoicesQ.data?.invoices ?? [], [invoicesQ.data])
  const pendingIds = useMemo(() => invoices.filter((i) => i.status === 'pending').map((i) => i.id), [invoices])
  const sums = useMemo(() => totals(invoices), [invoices])
  const shown = useMemo(
    () =>
      invoices.filter((i) =>
        filter === 'all' ? true : filter === 'open' ? i.status === 'pending' : i.status === 'paid',
      ),
    [invoices, filter],
  )

  // Payments that landed while nobody had the payment page open are confirmed here.
  useEffect(() => {
    if (!signedIn) return
    refreshPayments()
      .then((r) => {
        if (r.updated > 0) void invoicesQ.refetch()
      })
      .catch(() => null)
  }, [signedIn])

  usePolling(
    async () => {
      const updates = await checkUpdates(pendingIds).catch(() => null)
      if (!updates || updates.paid.length === 0) return
      success()
      if (!pushEnabled) {
        for (const id of updates.paid) {
          const inv = invoices.find((i) => i.id === id)
          if (inv) void notifyNow('Payment received', paidLine(inv), `tender://invoice/${id}`)
        }
      }
      void invoicesQ.refetch()
    },
    15_000,
    signedIn && pendingIds.length > 0,
  )

  async function onRefresh() {
    setRefreshing(true)
    try {
      await refreshPayments().catch(() => null)
      await invoicesQ.refetch()
    } finally {
      setRefreshing(false)
    }
  }

  async function onSignIn() {
    setSigningIn(true)
    setError(null)
    try {
      await signIn()
      success()
    } catch (e) {
      if (!isDeclined(e)) setError(friendlyError(e))
    } finally {
      setSigningIn(false)
    }
  }

  return (
    <Screen refreshing={refreshing} onRefresh={signedIn ? onRefresh : undefined}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Mark size={26} />
          <Text style={styles.wordmarkSmall}>tender</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Account"
          onPress={() => router.push('/account')}
          style={({ pressed }) => [styles.account, pressed && { opacity: 0.7 }]}
        >
          {genesis.data ? <View style={styles.accountDot} /> : null}
          <Text style={styles.accountText} numberOfLines={1}>
            {skr.data ?? shortAddress(wallet)}
          </Text>
        </Pressable>
      </View>

      <View style={styles.pair}>
        <Button title="New invoice" icon="plus" onPress={() => router.push('/new')} style={styles.half} />
        <Button title="Scan" icon="scan" variant="secondary" onPress={() => router.push('/scan')} style={styles.half} />
      </View>

      <View style={styles.shortcuts}>
        <Shortcut icon="keypad" label="Charge" onPress={() => router.push('/charge')} />
        <Shortcut icon="users" label="Clients" onPress={() => router.push('/clients')} />
        <Shortcut icon="swap" label="Rates" onPress={() => router.push('/rates')} />
        <Shortcut icon="user" label="Account" onPress={() => router.push('/account')} />
      </View>

      {!signedIn ? (
        <Card>
          <Txt variant="heading">Your invoices</Txt>
          <Txt>
            Sign in with your wallet to see your invoices and clients, get an alert when a client pays, and cancel links.
            Signing is free and sends nothing.
          </Txt>
          <Button title="Sign in" loading={signingIn} onPress={onSignIn} />
          {error ? <Notice strong>{error}</Notice> : null}
        </Card>
      ) : invoicesQ.isLoading ? (
        <Loading />
      ) : invoicesQ.error ? (
        <>
          <Notice strong>{friendlyError(invoicesQ.error)}</Notice>
          <Button title="Try again" variant="secondary" onPress={() => void invoicesQ.refetch()} />
        </>
      ) : invoices.length === 0 ? (
        <Card>
          <Txt variant="heading">No invoices yet</Txt>
          <Txt>Create one, then share the link or let your client scan the QR code.</Txt>
        </Card>
      ) : (
        <>
          <View style={styles.totals}>
            <Total label="Owed to you" value={formatUsdMicros(sums.owed.toString())} detail={`${sums.open} open${sums.overdue ? ` · ${sums.overdue} overdue` : ''}`} />
            <Total label="Paid this month" value={formatUsdMicros(sums.paidThisMonth.toString())} detail={`${sums.paid} paid in all`} />
          </View>
          <Segmented
            options={[
              { value: 'all', label: 'All' },
              { value: 'open', label: 'Open' },
              { value: 'paid', label: 'Paid' },
            ]}
            value={filter}
            onChange={setFilter}
          />
          {shown.length === 0 ? (
            <Notice>{filter === 'open' ? 'Nothing open. Every invoice is paid or cancelled.' : 'No paid invoices yet.'}</Notice>
          ) : (
            <View style={listStyle}>
              {shown.map((inv) => (
                <InvoiceRow key={inv.id} invoice={inv} />
              ))}
            </View>
          )}
          <Txt variant="small" style={styles.center}>
            Totals use each invoice's locked dollar value. Shake to scan from any screen.
          </Txt>
        </>
      )}
    </Screen>
  )
}

function Shortcut({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap()
        onPress()
      }}
      style={({ pressed }) => [styles.shortcut, pressed && { backgroundColor: colors.fill2 }]}
    >
      <Icon name={icon} size={20} color={colors.text2} />
      <Text style={styles.shortcutText}>{label}</Text>
    </Pressable>
  )
}

function Total({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <View style={styles.total}>
      <Text style={styles.totalLabel}>{label}</Text>
      <Text style={styles.totalValue}>{value}</Text>
      <Text style={styles.totalDetail}>{detail}</Text>
    </View>
  )
}

function paidLine(inv: HistoryItem): string {
  const from = inv.clientName ? ` from ${inv.clientName}` : ''
  return `${formatFiat(inv.fiatAmount, inv.currency)}${from} · ${inv.description}`
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmark: { color: colors.text, fontSize: 26, fontWeight: '600', letterSpacing: -0.6 },
  wordmarkSmall: { color: colors.text, fontSize: 21, fontWeight: '600', letterSpacing: -0.4 },
  hero: { paddingTop: 28 },
  points: { gap: 12, paddingVertical: 4 },
  prices: { gap: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  priceRowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  priceSymbol: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  priceChange: { color: colors.text3, fontSize: 13, fontVariant: ['tabular-nums'] },
  priceValue: { minWidth: 84, textAlign: 'right', color: colors.text, fontSize: 15, fontWeight: '500', fontVariant: ['tabular-nums'] },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52 },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '58%',
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    backgroundColor: colors.fill,
  },
  accountDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent },
  accountText: { color: colors.text, fontSize: 14, fontWeight: '500', flexShrink: 1 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  shortcuts: { flexDirection: 'row', gap: 10 },
  shortcut: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.bg2,
  },
  shortcutText: { color: colors.text2, fontSize: 13, fontWeight: '500' },
  totals: { flexDirection: 'row', gap: 10 },
  total: {
    flex: 1,
    gap: 4,
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.bg2,
  },
  totalLabel: { color: colors.text3, fontSize: 13 },
  totalValue: { color: colors.text, fontSize: 22, fontWeight: '600', letterSpacing: -0.4 },
  totalDetail: { color: colors.text3, fontSize: 12 },
  center: { textAlign: 'center' },
})
