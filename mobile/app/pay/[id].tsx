import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { router, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import {
  buildPayment,
  createQuote,
  getCuratedTokens,
  getHoldings,
  getInvoiceConfirmed,
  getStatus,
  markViewed,
  searchTokens,
} from '../../src/api'
import { Checks } from '../../src/components/Checks'
import { Icon } from '../../src/components/Icon'
import { TokenAvatar } from '../../src/components/TokenAvatar'
import { Button, Card, CoinGeckoCredit, Field, Label, Loading, Notice, Row, Screen, StatusText, TopBar, Txt } from '../../src/components/ui'
import { API_URL, explorerTx } from '../../src/config'
import { friendlyError, isDeclined } from '../../src/errors'
import {
  formatCountdown,
  formatDate,
  formatFiat,
  formatPrice,
  formatTokenAmount,
  formatUsd,
  formatUsdMicros,
  invoiceStatus,
  shortAddress,
} from '../../src/format'
import { bump, fail, success, warn } from '../../src/haptics'
import { useAlive, useDebounced, useNow } from '../../src/hooks'
import { cancelNotification, notifyLater, notifyNow } from '../../src/notifications'
import { sendBuiltTransaction, sleep } from '../../src/pay'
import { useGenesisToken, useSkrName } from '../../src/seeker'
import { useSession } from '../../src/session'
import { colors, radius } from '../../src/theme'
import type { QuoteResult } from '../../src/types'

type Phase = 'choose' | 'quoting' | 'quoted' | 'sending' | 'confirming' | 'paid' | 'unconfirmed'

export default function PayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { wallet, connect } = useSession()
  const { signAndSendTransactions, connection } = useMobileWallet()
  const queryClient = useQueryClient()
  const alive = useAlive()

  const [phase, setPhase] = useState<Phase>('choose')
  const [result, setResult] = useState<QuoteResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [signature, setSignature] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [connecting, setConnecting] = useState(false)
  const query = useDebounced(search.trim(), 350)

  const invoiceQ = useQuery({ queryKey: ['invoice', id], queryFn: () => getInvoiceConfirmed(id), enabled: !!id })
  const inv = invoiceQ.data?.invoice
  const open = inv?.status === 'pending'
  const payee = useSkrName(inv?.recipient)
  const payeeSeeker = useGenesisToken(inv?.recipient)

  const holdingsQ = useQuery({
    queryKey: ['holdings', id, wallet],
    queryFn: () => getHoldings(id, wallet as string),
    enabled: !!wallet && open && phase === 'choose',
  })
  const curatedQ = useQuery({ queryKey: ['curated-tokens'], queryFn: getCuratedTokens, enabled: open, staleTime: 60_000 })
  const searchQ = useQuery({
    queryKey: ['token-search', query],
    queryFn: ({ signal }) => searchTokens(query, signal),
    enabled: open && query.length >= 2,
    staleTime: 60_000,
  })

  const quote = result?.quote ?? null
  const now = useNow(phase === 'quoted')
  const remaining = quote ? Date.parse(quote.expiresAt) - now : 0
  const expired = !!quote && remaining <= 0

  // Tell the freelancer their link was opened (skipped when it is their own wallet).
  useEffect(() => {
    if (id) void markViewed(id)
  }, [id])

  // If the payer leaves the app with a price held, remind them before the lock ends.
  const reminder = useRef<string | null>(null)
  useEffect(() => {
    if (phase !== 'quoted' || !quote) return
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'active') {
        await cancelNotification(reminder.current)
        reminder.current = null
      } else if (!reminder.current) {
        const seconds = (Date.parse(quote.expiresAt) - Date.now()) / 1000 - 45
        reminder.current = await notifyLater(
          seconds,
          'Your price lock ends soon',
          `${formatTokenAmount(quote.amountRaw, quote.decimals)} ${quote.symbol} is held for under a minute more.`,
          `tender://pay/${id}`,
        )
      }
    })
    return () => {
      sub.remove()
      void cancelNotification(reminder.current)
      reminder.current = null
    }
  }, [phase, quote, id])

  async function onConnect() {
    setConnecting(true)
    setError(null)
    try {
      await connect()
    } catch (e) {
      if (!isDeclined(e)) setError(friendlyError(e))
    } finally {
      setConnecting(false)
    }
  }

  async function pick(mint: string) {
    setPhase('quoting')
    setError(null)
    setResult(null)
    try {
      const r = await createQuote(id, mint)
      if (!alive.current) return
      setResult(r)
      if (r.quote && !r.blocked) {
        setPhase('quoted')
        if (r.safety.level !== 'green' || r.liquidity.level !== 'green') warn()
        else bump()
      } else {
        setPhase('choose')
        warn()
      }
    } catch (e) {
      if (!alive.current) return
      setPhase('choose')
      setError(friendlyError(e))
      fail()
    }
  }

  async function waitForPayment() {
    setPhase('confirming')
    for (let i = 0; i < 45 && alive.current; i++) {
      await sleep(i < 6 ? 1500 : 3000)
      const s = await getStatus(id).catch(() => null)
      if (s?.status === 'paid') {
        if (!alive.current) return
        setPhase('paid')
        success()
        void queryClient.invalidateQueries({ queryKey: ['invoice', id] })
        if (AppState.currentState !== 'active' && inv) {
          void notifyNow('Payment confirmed', `${formatFiat(inv.fiatAmount, inv.currency)} to ${inv.freelancerName}`, `tender://pay/${id}`)
        }
        return
      }
    }
    if (alive.current) setPhase('unconfirmed')
  }

  async function pay() {
    if (!quote) return
    setError(null)
    setPhase('sending')
    try {
      const payer = wallet ?? (await connect())
      const built = await buildPayment(quote.id, payer)
      const sig = await sendBuiltTransaction(
        built.transaction,
        (tx, slot) => signAndSendTransactions(tx, slot),
        connection,
      )
      if (!alive.current) return
      setSignature(sig)
      await waitForPayment()
    } catch (e) {
      if (!alive.current) return
      // A wallet can drop the connection after it already sent the payment. Look before
      // offering a retry, so nobody pays twice.
      if (!isDeclined(e)) {
        for (let i = 0; i < 3; i++) {
          const s = await getStatus(id).catch(() => null)
          if (!alive.current) return
          if (s?.status === 'paid') {
            setPhase('paid')
            success()
            void queryClient.invalidateQueries({ queryKey: ['invoice', id] })
            return
          }
          if (i < 2) await sleep(2000)
        }
        fail()
      }
      setPhase('quoted')
      setError(friendlyError(e))
    }
  }

  if (!inv) {
    return (
      <Screen>
        <TopBar title="Pay" />
        {invoiceQ.error ? (
          <>
            <Notice strong>{friendlyError(invoiceQ.error)}</Notice>
            <Button title="Try again" variant="secondary" onPress={() => void invoiceQ.refetch()} />
          </>
        ) : (
          <Loading />
        )}
      </Screen>
    )
  }

  const status = invoiceStatus(inv.status, inv.dueDate)
  const amount = formatFiat(inv.fiatAmount, inv.currency)

  const header = (
    <View style={styles.head}>
      <View style={styles.payee}>
        <Txt variant="small">{payee.data ? `${inv.freelancerName} · ${payee.data}` : inv.freelancerName}</Txt>
        {payeeSeeker.data ? <Label>Verified Seeker owner</Label> : null}
      </View>
      <Txt variant="display">{amount}</Txt>
      <Txt>{inv.description}</Txt>
      <View style={styles.meta}>
        <StatusText label={status.label} tone={status.tone} />
        {inv.dueDate ? <Txt variant="small">Due {formatDate(inv.dueDate)}</Txt> : null}
      </View>
      <Notice>
        {inv.currency === 'USD'
          ? `The value was locked in US dollars on ${formatDate(inv.lockedAt)}.`
          : `Locked at ${formatUsdMicros(inv.usdMicros)} on ${formatDate(inv.lockedAt)}. Rate changes since then don't change what you pay.`}
      </Notice>
    </View>
  )

  // ---------- already settled ----------
  if (inv.status !== 'pending' && phase !== 'paid') {
    return (
      <Screen>
        <TopBar title="Pay" />
        {header}
        {inv.status === 'paid' ? (
          <Card>
            <Txt variant="heading">This invoice is paid</Txt>
            {invoiceQ.data?.paid ? (
              <Row
                label="Paid with"
                value={`${formatTokenAmount(invoiceQ.data.paid.paidRaw, invoiceQ.data.paid.paidDecimals)} ${invoiceQ.data.paid.paidSymbol}`}
              />
            ) : null}
            <Button
              title="Receipt"
              icon="receipt"
              variant="secondary"
              onPress={() => void Linking.openURL(`${API_URL}/api/invoices/${inv.id}/receipt`)}
            />
          </Card>
        ) : (
          <Notice strong>This invoice was cancelled, so it can't be paid.</Notice>
        )}
      </Screen>
    )
  }

  // ---------- done ----------
  if (phase === 'paid' || phase === 'confirming' || phase === 'unconfirmed') {
    return (
      <Screen
        footer={
          phase === 'confirming' ? null : (
            <>
              {phase === 'unconfirmed' ? <Button title="Check again" onPress={waitForPayment} /> : null}
              <Button
                title="Done"
                variant={phase === 'paid' ? 'primary' : 'secondary'}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              />
            </>
          )
        }
      >
        <View style={styles.done}>
          <View style={styles.doneMark}>
            {phase === 'confirming' ? <ActivityIndicator color={colors.text} /> : <Icon name="check" size={34} />}
          </View>
          <Txt variant="title" style={styles.center}>
            {phase === 'paid' ? 'Paid' : phase === 'confirming' ? 'Sent. Confirming…' : 'Sent, not confirmed yet'}
          </Txt>
          <Txt style={styles.center}>
            {phase === 'paid'
              ? `${amount} to ${inv.freelancerName}. The invoice is marked paid.`
              : phase === 'confirming'
                ? 'Waiting for the network to confirm the payment.'
                : 'The network has not confirmed it yet. This can take a minute when Solana is busy.'}
          </Txt>
        </View>
        {signature ? (
          <Card>
            <Row label="Transaction" value={shortAddress(signature)} mono />
            <Button
              title="View on explorer"
              icon="external"
              variant="secondary"
              onPress={() => void WebBrowser.openBrowserAsync(explorerTx(signature))}
            />
            {phase === 'paid' ? (
              <Button
                title="Receipt"
                icon="receipt"
                variant="secondary"
                onPress={() => void Linking.openURL(`${API_URL}/api/invoices/${inv.id}/receipt`)}
              />
            ) : null}
          </Card>
        ) : null}
      </Screen>
    )
  }

  // ---------- price held: review and pay ----------
  if ((phase === 'quoted' || phase === 'sending') && result && quote) {
    const tokenAmount = `${formatTokenAmount(quote.amountRaw, quote.decimals)} ${quote.symbol}`
    return (
      <Screen
        footer={
          <>
            {expired ? (
              <Button title="Get a new price" onPress={() => pick(quote.mint)} />
            ) : (
              <Button title={`Pay ${tokenAmount}`} loading={phase === 'sending'} onPress={pay} />
            )}
            <Button
              title="Choose another token"
              variant="quiet"
              disabled={phase === 'sending'}
              onPress={() => {
                setResult(null)
                setPhase('choose')
              }}
            />
          </>
        }
      >
        <TopBar title="Pay" />
        {header}

        <Card>
          <View style={styles.quoteHead}>
            <TokenAvatar uri={result.token.image} symbol={quote.symbol} size={40} />
            <View style={styles.flex}>
              <Txt variant="small">You pay</Txt>
              <Text style={styles.quoteAmount}>{tokenAmount}</Text>
            </View>
          </View>
          <Row label="Price" value={`${formatPrice(quote.priceUsd)} per ${quote.symbol}`} />
          {quote.autoConvert ? (
            <Row
              label={`${inv.freelancerName} gets`}
              value={`${formatTokenAmount(quote.receiveRaw, quote.receiveDecimals)} USDC`}
            />
          ) : null}
          <View style={styles.timerRow}>
            <Text style={styles.timerLabel}>{expired ? 'Price lock ended' : 'Price held for'}</Text>
            <Text style={[styles.timer, expired && styles.timerDone]}>{formatCountdown(remaining)}</Text>
          </View>
        </Card>

        <Checks safety={result.safety} liquidity={result.liquidity} />

        {phase === 'sending' ? <Notice>Approve the payment in your wallet.</Notice> : null}
        {error ? <Notice strong>{error}</Notice> : null}
        <CoinGeckoCredit />
      </Screen>
    )
  }

  // ---------- choose a token ----------
  const holdings = holdingsQ.data?.holdings ?? []
  const heldMints = new Set(holdings.map((h) => h.mint))
  const curated = (curatedQ.data?.tokens ?? []).filter((t) => !heldMints.has(t.mint))
  const found = query.length >= 2 ? (searchQ.data?.tokens ?? []) : []

  return (
    <Screen>
      <TopBar title="Pay" />
      {header}

      {result?.blocked ? (
        <>
          <Checks safety={result.safety} liquidity={result.liquidity} />
          <Notice strong>{result.blocked}</Notice>
        </>
      ) : null}
      {error ? <Notice strong>{error}</Notice> : null}
      {phase === 'quoting' ? <Notice>Getting a price and checking the token…</Notice> : null}

      {!wallet ? (
        <Card>
          <Txt variant="heading">Pay from your wallet</Txt>
          <Txt>Connect to see which of your tokens can cover this invoice. You approve the payment in the wallet.</Txt>
          <Button title="Connect wallet" icon="wallet" loading={connecting} onPress={onConnect} />
        </Card>
      ) : (
        <View style={styles.section}>
          <Txt variant="label">In your wallet</Txt>
          {holdingsQ.isLoading ? (
            <Loading />
          ) : holdingsQ.error ? (
            <Notice>{friendlyError(holdingsQ.error)}</Notice>
          ) : holdings.length === 0 ? (
            <Notice>No priced tokens found in {shortAddress(wallet)}.</Notice>
          ) : (
            <View style={styles.list}>
              {holdings.map((h) => (
                <TokenRow
                  key={h.mint}
                  image={h.image}
                  symbol={h.symbol}
                  title={h.symbol}
                  detail={`${formatTokenAmount(h.amountRaw, h.decimals)} · ${formatUsd(h.valueUsd)}`}
                  side={h.enough ? 'Covers it' : 'Not enough'}
                  disabled={!h.enough || phase === 'quoting'}
                  onPress={() => pick(h.mint)}
                />
              ))}
            </View>
          )}
          {holdingsQ.data?.lowSol ? (
            <Notice strong>This wallet has very little SOL. Keep a small amount for network fees.</Notice>
          ) : null}
        </View>
      )}

      {curated.length > 0 ? (
        <View style={styles.section}>
          <Txt variant="label">Other tokens</Txt>
          <View style={styles.list}>
            {curated.map((t) => (
              <TokenRow
                key={t.mint}
                image={t.image}
                symbol={t.symbol}
                title={t.symbol}
                detail={t.name ?? ''}
                side={formatPrice(t.priceUsd)}
                disabled={phase === 'quoting'}
                onPress={() => pick(t.mint)}
              />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Field
          label="Any Solana token"
          value={search}
          onChangeText={setSearch}
          placeholder="Name, ticker or mint address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQ.isFetching ? <Loading /> : null}
        {found.length > 0 ? (
          <View style={styles.list}>
            {found.map((t) => (
              <TokenRow
                key={t.mint}
                image={t.image}
                symbol={t.symbol}
                title={t.symbol}
                detail={`${t.name ?? shortAddress(t.mint)} · ${formatUsd(t.liquidityUsd)} liquidity`}
                side={formatPrice(t.priceUsd)}
                disabled={phase === 'quoting'}
                onPress={() => pick(t.mint)}
              />
            ))}
          </View>
        ) : query.length >= 2 && searchQ.isSuccess ? (
          <Notice>No Solana tokens match “{query}”.</Notice>
        ) : null}
      </View>

      <CoinGeckoCredit />
    </Screen>
  )
}

function TokenRow({
  image,
  symbol,
  title,
  detail,
  side,
  disabled,
  onPress,
}: {
  image: string | null
  symbol: string
  title: string
  detail: string
  side: string
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, disabled && styles.rowDisabled, pressed && { backgroundColor: colors.fill2 }]}
    >
      <TokenAvatar uri={image} symbol={symbol} />
      <View style={styles.flex}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? (
          <Text style={styles.rowDetail} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Text style={styles.rowSide}>{side}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  head: { gap: 8 },
  payee: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 12, rowGap: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 4 },
  section: { gap: 10 },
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
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowDisabled: { opacity: 0.45 },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
  rowDetail: { color: colors.text3, fontSize: 13, marginTop: 2 },
  rowSide: { color: colors.text2, fontSize: 13, fontWeight: '500' },
  flex: { flex: 1 },
  quoteHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  quoteAmount: { color: colors.text, fontSize: 24, fontWeight: '600', letterSpacing: -0.4 },
  timerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  timerLabel: { color: colors.text3, fontSize: 14 },
  timer: { color: colors.accent, fontSize: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
  timerDone: { color: colors.text3 },
  done: { alignItems: 'center', gap: 12, paddingTop: 48, paddingBottom: 8 },
  doneMark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.fill,
  },
  center: { textAlign: 'center' },
})
