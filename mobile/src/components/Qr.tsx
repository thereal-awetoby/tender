import { StyleSheet, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { colors, radius } from '../theme'

/** Dark modules on a light card, so any camera reads it. */
export function Qr({ value, size = 220 }: { value: string; size?: number }) {
  return (
    <View style={styles.card}>
      <QRCode value={value} size={size} color={colors.onLight} backgroundColor={colors.text} ecl="M" quietZone={0} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { alignSelf: 'center', padding: 18, backgroundColor: colors.text, borderRadius: radius.lg },
})
