import { useQuery } from '@tanstack/react-query'
import { useMobileWallet } from '@wallet-ui/react-native-web3js'
import { router, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import { Button, Card, Loading, Notice, Row, Screen, TopBar, Txt } from '../src/components/ui'
import { explorerTx } from '../src/config'
import { friendlyError, isDeclined } from '../src/errors'
import { shortAddress } from '../src/format'
import { fail, success } from '../src/haptics'
import { sendBuiltTransaction } from '../src/pay'
import { useSession } from '../src/session'
import { colors, radius } from '../src/theme'

interface RequestInfo {
  label: string
  icon: string | null
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { ...init, credentials: 'omit', headers: { Accept: 'application/json', ...(init?.headers ?? {}) } })
  } catch {
    throw new Error('Could not reach the payment request. Check your internet and try again.')
  }
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
  if (!res.ok) {
    const message = (json && (json.error ?? json.message)) || `The payment request failed (${res.status}).`
    throw new Error(String(message))
  }
  return json as T
}

/** A Solana Pay transaction request from any merchant: the merchant builds it, the wallet shows and signs it. */
export default function SolanaPayScreen() {
  const { link } = useLocalSearchParams<{ link: string }>()
  const { wallet, connect } = useSession()
  const { signAndSendTransactions, connection } = useMobileWallet()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [signature, setSignature] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const host = /^https:\/\/([^/?#]+)/i.exec(link ?? '')?.[1] ?? ''
  const infoQ = useQuery({
    queryKey: ['solana-pay', link],
    queryFn: async (): Promise<RequestInfo> => {
      const info = await requestJson<{ label?: unknown; icon?: unknown }>(link)
      const icon = typeof info.icon === 'string' && /^https:\/\/.+\.(png|jpe?g|webp)(\?.*)?$/i.test(info.icon) ? info.icon : null
      return { label: typeof info.label === 'string' ? info.label : host, icon }
    },
    enabled: !!link,
  })

  async function approve() {
    setBusy(true)
    setError(null)
    try {
      const account = wallet ?? (await connect())
      const built = await requestJson<{ transaction?: unknown; message?: unknown }>(link, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account }),
      })
      if (typeof built.transaction !== 'string') throw new Error('The merchant did not return a transaction.')
      if (typeof built.message === 'string') setNote(built.message)
      const sig = await sendBuiltTransaction(built.transaction, (tx, slot) => signAndSendTransactions(tx, slot), connection)
      setSignature(sig)
      success()
    } catch (e) {
      if (!isDeclined(e)) fail()
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  if (!link) {
    return (
      <Screen>
        <TopBar title="Solana Pay" />
        <Notice strong>This payment request has no link.</Notice>
      </Screen>
    )
  }

  if (signature) {
    return (
      <Screen footer={<Button title="Done" onPress={() => router.replace('/')} />}>
        <TopBar title="Solana Pay" />
        <Txt variant="title">Sent</Txt>
        <Txt>Your wallet sent the payment to {infoQ.data?.label ?? host}.</Txt>
        {note ? <Notice>{note}</Notice> : null}
        <Card>
          <Row label="Transaction" value={shortAddress(signature)} mono />
          <Button
            title="View on explorer"
            icon="external"
            variant="secondary"
            onPress={() => void WebBrowser.openBrowserAsync(explorerTx(signature))}
          />
        </Card>
      </Screen>
    )
  }

  return (
    <Screen footer={<Button title="Review in wallet" icon="wallet" loading={busy} disabled={!infoQ.data} onPress={approve} />}>
      <TopBar title="Solana Pay" />
      {infoQ.isLoading ? (
        <Loading />
      ) : infoQ.error ? (
        <Notice strong>{friendlyError(infoQ.error)}</Notice>
      ) : infoQ.data ? (
        <Card>
          <View style={styles.merchant}>
            {infoQ.data.icon ? <Image source={{ uri: infoQ.data.icon }} style={styles.icon} /> : null}
            <View style={styles.flex}>
              <Txt variant="heading">{infoQ.data.label}</Txt>
              <Txt variant="small">Requested by {host}</Txt>
            </View>
          </View>
          <Txt>
            The merchant builds the transaction. Your wallet shows exactly what it does before you approve, and you can
            decline there.
          </Txt>
        </Card>
      ) : null}
      {error ? <Notice strong>{error}</Notice> : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  merchant: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.bg3 },
  flex: { flex: 1 },
})
