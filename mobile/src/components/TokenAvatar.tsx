import { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { colors } from '../theme'

/** The token's CoinGecko logo, or its first letter when there is none or it fails to load. */
export function TokenAvatar({ uri, symbol, size = 36 }: { uri: string | null | undefined; symbol: string; size?: number }) {
  const [failed, setFailed] = useState(false)
  const box = { width: size, height: size, borderRadius: size / 2 }
  if (uri && !failed && uri.startsWith('https://') && !uri.includes('missing')) {
    return <Image source={{ uri }} style={[styles.base, box]} onError={() => setFailed(true)} />
  }
  return (
    <View style={[styles.base, styles.letterBox, box]}>
      <Text style={[styles.letter, { fontSize: size * 0.42 }]}>{(symbol || '?').slice(0, 1).toUpperCase()}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.bg3, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  letterBox: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: colors.text2, fontWeight: '600' },
})
