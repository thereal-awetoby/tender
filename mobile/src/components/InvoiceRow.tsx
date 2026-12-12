import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { formatDate, formatFiat, invoiceStatus } from '../format'
import { colors, radius } from '../theme'
import type { HistoryItem } from '../types'
import { StatusText } from './ui'

/** One invoice in a list: who and what on the left, amount and status on the right. */
export function InvoiceRow({ invoice, showClient = true }: { invoice: HistoryItem; showClient?: boolean }) {
  const status = invoiceStatus(invoice.status, invoice.dueDate)
  const title = showClient ? invoice.clientName || invoice.description : invoice.description
  const sub = [
    showClient && invoice.clientName ? invoice.description : null,
    formatDate(invoice.createdAt),
    invoice.viewedAt && invoice.status === 'pending' ? 'opened' : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/invoice/${invoice.id}`)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fill2 }]}
    >
      <View style={styles.main}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <View style={styles.side}>
        <Text style={styles.amount}>{formatFiat(invoice.fiatAmount, invoice.currency)}</Text>
        <StatusText label={status.label} tone={status.tone} />
      </View>
    </Pressable>
  )
}

export const listStyle = StyleSheet.create({
  list: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    backgroundColor: colors.bg2,
    overflow: 'hidden',
  },
}).list

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  main: { flex: 1, gap: 4 },
  title: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.text3, fontSize: 13 },
  side: { alignItems: 'flex-end', gap: 6 },
  amount: { color: colors.text, fontSize: 15, fontWeight: '600' },
})
