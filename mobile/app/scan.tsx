import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import { router, useIsFocused } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useRef, useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, IconButton, Loading, Screen, TopBar, Txt } from '../src/components/ui'
import { bump, warn } from '../src/haptics'
import { parseScan } from '../src/links'
import { colors, radius } from '../src/theme'

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const focused = useIsFocused()
  const [torch, setTorch] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const handled = useRef(false)
  const lastSeen = useRef('')

  if (!permission) {
    return (
      <Screen>
        <TopBar title="Scan" />
        <Loading />
      </Screen>
    )
  }

  if (!permission.granted) {
    return (
      <Screen
        footer={
          permission.canAskAgain ? (
            <Button title="Allow camera" onPress={() => void requestPermission()} />
          ) : (
            <Button title="Open settings" onPress={() => void Linking.openSettings()} />
          )
        }
      >
        <TopBar title="Scan" />
        <Txt variant="title">Scan a payment code</Txt>
        <Txt>
          Tender uses the camera only to read QR codes: Tender invoices and Solana Pay requests. Nothing is recorded.
        </Txt>
      </Screen>
    )
  }

  function onScanned({ data }: BarcodeScanningResult) {
    // The camera reports the same code many times a second; act on each code once.
    if (handled.current || data === lastSeen.current) return
    lastSeen.current = data
    const target = parseScan(data)
    switch (target.kind) {
      case 'invoice':
        handled.current = true
        bump()
        router.replace(`/pay/${target.id}`)
        return
      case 'solana-pay':
        handled.current = true
        bump()
        router.replace({ pathname: '/solana-pay', params: { link: target.link } })
        return
      case 'web':
        handled.current = true
        bump()
        void WebBrowser.openBrowserAsync(target.url).finally(() => {
          handled.current = false
        })
        return
    }
    warn()
    setMessage(
      target.kind === 'transfer'
        ? 'This is a wallet transfer code. Open it with your wallet app.'
        : 'This QR code is not a Tender invoice or a Solana Pay request.',
    )
  }

  return (
    <View style={styles.root}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        active={focused}
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={onScanned}
      />
      <SafeAreaView style={styles.overlay} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.bar}>
          <TopBar
            right={<IconButton name="flash" label={torch ? 'Turn off light' : 'Turn on light'} onPress={() => setTorch((v) => !v)} />}
          />
        </View>
        <View style={styles.frameWrap}>
          <View style={styles.frame} />
        </View>
        <View style={styles.bottom}>
          <Text style={styles.hint}>Point at a Tender invoice QR or a Solana Pay code</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
        </View>
      </SafeAreaView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  overlay: { flex: 1, justifyContent: 'space-between' },
  bar: { paddingHorizontal: 20 },
  frameWrap: { alignItems: 'center' },
  frame: {
    width: 248,
    height: 248,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  bottom: { paddingHorizontal: 24, paddingBottom: 28, gap: 10, alignItems: 'center' },
  hint: { color: colors.text, fontSize: 15, fontWeight: '500', textAlign: 'center' },
  message: {
    color: colors.text,
    fontSize: 14,
    textAlign: 'center',
    backgroundColor: 'rgba(11, 11, 10, 0.78)',
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    overflow: 'hidden',
  },
})
