import * as Clipboard from 'expo-clipboard'
import Constants from 'expo-constants'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Button, Card, Divider, Label, Notice, Row, Screen, TopBar, Txt } from '../src/components/ui'
import { API_URL } from '../src/config'
import { friendlyError, isDeclined } from '../src/errors'
import { shortAddress } from '../src/format'
import { success } from '../src/haptics'
import { notificationsAllowed } from '../src/notifications'
import { useGenesisToken, useSkrName } from '../src/seeker'
import { useSession } from '../src/session'

export default function AccountScreen() {
  const { wallet, signedIn, pushEnabled, signIn, signOut, enableAlerts, connect } = useSession()
  const skr = useSkrName(wallet)
  const genesis = useGenesisToken(wallet)
  const [alertsAllowed, setAlertsAllowed] = useState<boolean | null>(null)
  const [busy, setBusy] = useState<'signin' | 'alerts' | 'signout' | 'connect' | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    void notificationsAllowed().then(setAlertsAllowed)
  }, [pushEnabled])

  async function run(kind: NonNullable<typeof busy>, task: () => Promise<void>) {
    setBusy(kind)
    setMessage(null)
    try {
      await task()
    } catch (e) {
      if (!isDeclined(e)) setMessage(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }

  const genesisText = genesis.isLoading
    ? 'Checking…'
    : genesis.error
      ? 'Could not check right now'
      : genesis.data
        ? 'Held in this wallet'
        : 'Not in this wallet'

  const alertsText = pushEnabled
    ? 'On, sent to this phone'
    : alertsAllowed
      ? 'On while Tender is open'
      : 'Off'

  if (!wallet) {
    return (
      <Screen footer={<Button title="Connect wallet" icon="wallet" loading={busy === 'connect'} onPress={() => run('connect', async () => void (await connect()))} />}>
        <TopBar title="Account" />
        <Txt>Connect a wallet to create invoices and receive payments.</Txt>
        {message ? <Notice strong>{message}</Notice> : null}
      </Screen>
    )
  }

  return (
    <Screen>
      <TopBar title="Account" />

      <Card>
        <Row label="Wallet" value={shortAddress(wallet)} mono />
        <Row label=".skr name" value={skr.isLoading ? 'Checking…' : (skr.data ?? 'None found')} />
        <Row label="Seeker Genesis Token" value={genesisText} />
        {genesis.data ? <Label>Verified Seeker owner</Label> : null}
        <Button
          title={copied ? 'Copied' : 'Copy address'}
          icon={copied ? 'check' : 'copy'}
          variant="secondary"
          onPress={async () => {
            await Clipboard.setStringAsync(wallet)
            success()
            setCopied(true)
            setTimeout(() => setCopied(false), 1800)
          }}
        />
      </Card>

      <Card>
        <Row label="Signed in" value={signedIn ? 'Yes' : 'No'} />
        <Row label="Payment alerts" value={alertsText} />
        <Divider />
        {!signedIn ? (
          <Button title="Sign in" loading={busy === 'signin'} onPress={() => run('signin', signIn)} />
        ) : !pushEnabled ? (
          <Button
            title="Turn on payment alerts"
            icon="bell"
            variant="secondary"
            loading={busy === 'alerts'}
            onPress={() =>
              run('alerts', async () => {
                const result = await enableAlerts()
                setAlertsAllowed(result !== 'denied')
                if (result === 'denied') setMessage('Notifications are off for Tender. Turn them on in Android settings.')
                if (result === 'local') setMessage('Alerts show while Tender is open. Alerts with the app closed need push set up for this build.')
              })
            }
          />
        ) : null}
        <Txt variant="small">
          Signing in proves you own this wallet by signing a message. It is free and sends no transaction.
        </Txt>
      </Card>

      {message ? <Notice strong>{message}</Notice> : null}

      <View style={styles.links}>
        <Button
          title="Open Tender on the web"
          icon="external"
          variant="secondary"
          onPress={() => void WebBrowser.openBrowserAsync(API_URL)}
        />
        <Button
          title={signedIn ? 'Sign out and disconnect' : 'Disconnect wallet'}
          variant="quiet"
          loading={busy === 'signout'}
          onPress={() =>
            run('signout', async () => {
              await signOut()
              router.replace('/')
            })
          }
        />
      </View>

      <Txt variant="small" style={styles.center}>
        Tender {Constants.expoConfig?.version ?? ''}
      </Txt>
    </Screen>
  )
}

const styles = StyleSheet.create({
  links: { gap: 6 },
  center: { textAlign: 'center' },
})
