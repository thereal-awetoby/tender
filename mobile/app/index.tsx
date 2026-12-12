import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { checkUpdates, getMyInvoices, refreshPayments } from '../src/api'
import { Mark } from '../src/components/Icon'
import { Button, Card, CoinGeckoCredit, Label, Loading, Notice, Screen, StatusText, Txt } from '../src/components/ui'
import { friendlyError, isDeclined } from '../src/errors'
import { formatDate, formatFiat, invoiceStatus, shortAddress } from '../src/format'
import { success } from '../src/haptics'
import { usePolling } from '../src/hooks'
import { notifyNow } from '../src/notifications'
import { useGenesisToken, useSkrName } from '../src/seeker'
import { useSession } from '../src/session'
import { colors, radius } from '../src/theme'
import type { HistoryItem } from '../src/types'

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
          <Button title="Scan to pay" icon="scan" variant="secondary" onPress={() => router.push('/scan')} />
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

      {error ? <Notice strong>{error}</Notice> : null}
      <CoinGeckoCredit />
    </Screen>
  )
}

function Dashboard({ wallet }: { wallet: string }) {
  const { signedIn, signIn, pushEnabled } = useSession()
  const skr = useSkrName(wallet)
  const genesis = useGenesisToken(wallet)
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const invoicesQ = useQuery({
    queryKey: ['my-invoices', wallet],
    queryFn: getMyInvoices,
    enabled: signedIn,
  })
  const invoices = useMemo(() => invoicesQ.data?.invoices ?? [], [invoicesQ.data])
  const pendingIds = useMemo(() => invoices.filter((i) => i.status === 'pending').map((i) => i.id), [invoices])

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

  const counts = useMemo(() => {
    let open = 0
    let late = 0
    let paid = 0
    for (const i of invoices) {
      if (i.status === 'paid') paid++
      else if (i.status === 'pending') {
        open++
        if (invoiceStatus(i.status, i.dueDate).tone === 'attention') late++
      }
    }
    return { open, late, paid }
  }, [invoices])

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

      <View style={styles.actions}>
        <Button title="New invoice" icon="plus" onPress={() => router.push('/new')} style={styles.action} />
        <Button title="Scan" icon="scan" variant="secondary" onPress={() => router.push('/scan')} style={styles.action} />
      </View>
      <Txt variant="small" style={styles.center}>
        Shake your phone on any screen to scan.
      </Txt>

      {!signedIn ? (
        <Card>
          <Txt variant="heading">Your invoices</Txt>
          <Txt>
            Sign in with your wallet to see your invoices, get an alert when a client pays, and cancel links. Signing is
            free and sends nothing.
          </Txt>
          <Button title="Sign in" loading={signingIn} onPress={onSignIn} />
          {error ? <Notice strong>{error}</Notice> : null}
        </Card>
      ) : invoicesQ.isLoading ? (
        <Loading />
      ) : invoicesQ.error ? (
        <Notice strong>{friendlyError(invoicesQ.error)}</Notice>
      ) : invoices.length === 0 ? (
        <Card>
          <Txt variant="heading">No invoices yet</Txt>
          <Txt>Create one, then share the link or let your client scan the QR code.</Txt>
        </Card>
      ) : (
        <>
          <Text style={styles.summary}>
            {[
              `${counts.open} open`,
              counts.late ? `${counts.late} due or overdue` : null,
              `${counts.paid} paid`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <View style={styles.list}>
            {invoices.map((inv) => (
              <InvoiceRow key={inv.id} invoice={inv} />
            ))}
          </View>
        </>
      )}
    </Screen>
  )
}

function paidLine(inv: HistoryItem): string {
  const from = inv.clientName ? ` from ${inv.clientName}` : ''
  return `${formatFiat(inv.fiatAmount, inv.currency)}${from} · ${inv.description}`
}

function InvoiceRow({ invoice }: { invoice: HistoryItem }) {
  const status = invoiceStatus(invoice.status, invoice.dueDate)
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/invoice/${invoice.id}`)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fill2 }]}
    >
      <View style={styles.rowMain}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {invoice.clientName || invoice.description}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {invoice.clientName ? `${invoice.description} · ` : ''}
          {formatDate(invoice.createdAt)}
          {invoice.viewedAt && invoice.status === 'pending' ? ' · opened' : ''}
        </Text>
      </View>
      <View style={styles.rowSide}>
        <Text style={styles.rowAmount}>{formatFiat(invoice.fiatAmount, invoice.currency)}</Text>
        <StatusText label={status.label} tone={status.tone} />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmark: { color: colors.text, fontSize: 26, fontWeight: '600', letterSpacing: -0.6 },
  wordmarkSmall: { color: colors.text, fontSize: 21, fontWeight: '600', letterSpacing: -0.4 },
  hero: { paddingTop: 28 },
  points: { gap: 12, paddingVertical: 4 },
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
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1 },
  center: { textAlign: 'center' },
  summary: { color: colors.text3, fontSize: 13 },
  list: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.bg2,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowMain: { flex: 1, gap: 4 },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  rowSub: { color: colors.text3, fontSize: 13 },
  rowSide: { alignItems: 'flex-end', gap: 6 },
  rowAmount: { color: colors.text, fontSize: 15, fontWeight: '600' },
})
