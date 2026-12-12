import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { router, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useRef, useState } from 'react'
import { Alert, AppState, Linking, Share, StyleSheet, Text, View } from 'react-native'
import { cancelInvoice, getInvoice, getStatus } from '../../src/api'
import { IconButton, Button, Card, CoinGeckoCredit, Divider, Loading, Notice, Row, Screen, StatusText, TopBar, Txt } from '../../src/components/ui'
import { Qr } from '../../src/components/Qr'
import { API_URL, explorerTx, payLink } from '../../src/config'
import { friendlyError } from '../../src/errors'
import { formatDate, formatFiat, formatTokenAmount, formatUsdMicros, invoiceStatus, shortAddress } from '../../src/format'
import { fail, success } from '../../src/haptics'
import { notifyNow } from '../../src/notifications'
import { useSession } from '../../src/session'
import { colors } from '../../src/theme'
import type { InvoiceResponse } from '../../src/types'

/** Loads the invoice; while it is open, also asks the server to look for its payment on-chain. */
async function loadInvoice(id: string): Promise<InvoiceResponse> {
  const data = await getInvoice(id)
  if (data.invoice.status === 'paid') return data
  const status = await getStatus(id).catch(() => null)
  return status && status.status !== data.invoice.status ? getInvoice(id) : data
}

export default function InvoiceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { wallet, signedIn } = useSession()
  const [copied, setCopied] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const q = useQuery({
    queryKey: ['invoice', id],
    queryFn: () => loadInvoice(id),
    enabled: !!id,
    refetchInterval: (query) => (query.state.data?.invoice.status === 'pending' ? 5000 : false),
  })

  const status = q.data?.invoice.status
  const previous = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (previous.current === 'pending' && status === 'paid' && q.data) {
      success()
      if (AppState.currentState !== 'active') {
        const inv = q.data.invoice
        void notifyNow('Payment received', `${formatFiat(inv.fiatAmount, inv.currency)} · ${inv.description}`, `tender://invoice/${inv.id}`)
      }
    }
    previous.current = status
  }, [status, q.data])

  if (!q.data) {
    return (
      <Screen>
        <TopBar title="Invoice" />
        {q.error ? <Notice strong>{friendlyError(q.error)}</Notice> : <Loading />}
      </Screen>
    )
  }

  const { invoice: inv, paid, createdAt } = q.data
  const link = payLink(inv.id)
  const owner = wallet === inv.recipient
  const state = invoiceStatus(inv.status, inv.dueDate)
  const amount = formatFiat(inv.fiatAmount, inv.currency)

  async function share() {
    await Share.share({
      message: `${inv.freelancerName}: ${amount} for ${inv.description}. Pay with any Solana token: ${link}`,
    }).catch(() => null)
  }

  async function copy() {
    await Clipboard.setStringAsync(link)
    success()
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  function confirmCancel() {
    Alert.alert('Cancel this invoice?', 'The payment link stops taking payments. This cannot be undone.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel invoice',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true)
          setError(null)
          try {
            await cancelInvoice(inv.id)
            await q.refetch()
          } catch (e) {
            fail()
            setError(friendlyError(e))
          } finally {
            setCancelling(false)
          }
        },
      },
    ])
  }

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      <TopBar
        title="Invoice"
        right={inv.status === 'pending' ? <IconButton name="share" label="Share payment link" onPress={share} /> : null}
      />

      <View style={styles.head}>
        <StatusText label={state.label} tone={state.tone} />
        <Txt variant="display">{amount}</Txt>
        <Txt>
          {inv.currency === 'USD'
            ? `Locked in US dollars on ${formatDate(inv.lockedAt)}.`
            : `Locked at ${formatUsdMicros(inv.usdMicros)} on ${formatDate(inv.lockedAt)}. The client pays this dollar value in any token.`}
        </Txt>
      </View>

      <Card>
        <Row label="For" value={inv.description} />
        {inv.clientName ? <Row label="Client" value={inv.clientName} /> : null}
        <Row label="From" value={inv.freelancerName} />
        <Row label="Due" value={inv.dueDate ? formatDate(inv.dueDate) : 'On receipt'} />
        <Row label="Created" value={formatDate(createdAt)} />
        {inv.autoConvert ? <Row label="Settles in" value="USDC" /> : null}
      </Card>

      {inv.status === 'pending' && owner ? (
        <>
          <Qr value={link} />
          <Txt variant="small" style={styles.center}>
            Your client scans this with any camera or with Tender, then pays from their wallet.
          </Txt>
          <View style={styles.pair}>
            <Button title="Share link" icon="share" onPress={share} style={styles.half} />
            <Button title={copied ? 'Copied' : 'Copy link'} icon={copied ? 'check' : 'copy'} variant="secondary" onPress={copy} style={styles.half} />
          </View>
        </>
      ) : null}

      {inv.status === 'pending' && !owner ? <Button title="Pay this invoice" onPress={() => router.replace(`/pay/${inv.id}`)} /> : null}

      {inv.status === 'paid' && paid ? (
        <Card>
          <Txt variant="heading">Payment</Txt>
          <Row label="Paid" value={formatDate(paid.at)} />
          <Row label="Paid with" value={`${formatTokenAmount(paid.paidRaw, paid.paidDecimals)} ${paid.paidSymbol}`} />
          <Row label="Received" value={`${formatTokenAmount(paid.receivedRaw, paid.receivedDecimals)} ${paid.receivedSymbol}`} />
          {paid.converted ? <Txt variant="small">Converted to {paid.receivedSymbol} in the same transaction.</Txt> : null}
          <Divider />
          <Row label="Transaction" value={shortAddress(paid.signature)} mono />
          <View style={styles.pair}>
            <Button
              title="Receipt"
              icon="receipt"
              variant="secondary"
              onPress={() => void Linking.openURL(`${API_URL}/api/invoices/${inv.id}/receipt`)}
              style={styles.half}
            />
            <Button
              title="Explorer"
              icon="external"
              variant="secondary"
              onPress={() => void WebBrowser.openBrowserAsync(explorerTx(paid.signature))}
              style={styles.half}
            />
          </View>
        </Card>
      ) : null}

      {inv.status === 'cancelled' ? <Notice>This invoice was cancelled. Its link no longer takes payments.</Notice> : null}

      {inv.status === 'pending' && owner && signedIn ? (
        <Button title="Cancel invoice" variant="quiet" loading={cancelling} onPress={confirmCancel} />
      ) : null}

      {error ? <Notice strong>{error}</Notice> : null}
      <Text style={styles.link} selectable>
        {link}
      </Text>
      <CoinGeckoCredit />
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { gap: 10, paddingTop: 4 },
  center: { textAlign: 'center' },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  link: { color: colors.text4, fontSize: 12, textAlign: 'center' },
})
