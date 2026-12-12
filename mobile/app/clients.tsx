import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { getMyInvoices } from '../src/api'
import { listStyle } from '../src/components/InvoiceRow'
import { Button, Card, Loading, Notice, Screen, StatusText, TopBar, Txt } from '../src/components/ui'
import { clientSummaries, type ClientSummary } from '../src/clients'
import { friendlyError } from '../src/errors'
import { formatDate, formatUsdMicros } from '../src/format'
import { useSession } from '../src/session'
import { colors } from '../src/theme'

/** Everyone you've invoiced: who owes what, overdue first. */
export default function ClientsScreen() {
  const { wallet, signedIn } = useSession()
  const q = useQuery({ queryKey: ['my-invoices', wallet], queryFn: getMyInvoices, enabled: signedIn })
  const clients = useMemo(() => clientSummaries(q.data?.invoices ?? []), [q.data])

  return (
    <Screen refreshing={q.isRefetching} onRefresh={signedIn ? () => void q.refetch() : undefined}>
      <TopBar title="Clients" />
      {!signedIn ? (
        <Card>
          <Txt>Sign in on the home screen to see your clients.</Txt>
          <Button title="Go to home" variant="secondary" onPress={() => router.replace('/')} />
        </Card>
      ) : q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <>
          <Notice strong>{friendlyError(q.error)}</Notice>
          <Button title="Try again" variant="secondary" onPress={() => void q.refetch()} />
        </>
      ) : clients.length === 0 ? (
        <Card>
          <Txt variant="heading">No clients yet</Txt>
          <Txt>Clients appear here once you invoice them by name.</Txt>
        </Card>
      ) : (
        <View style={listStyle}>
          {clients.map((c) => (
            <ClientRow key={c.key || '(none)'} client={c} />
          ))}
        </View>
      )}
    </Screen>
  )
}

function ClientRow({ client }: { client: ClientSummary }) {
  const zero = BigInt(0)
  const status =
    client.overdueCount > 0
      ? { label: `${client.overdueCount} overdue`, tone: 'attention' as const }
      : client.outstandingMicros > zero
        ? { label: `Owes ${formatUsdMicros(client.outstandingMicros.toString())}`, tone: 'open' as const }
        : { label: 'All paid', tone: 'done' as const }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/client', params: { key: client.key } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.fill2 }]}
    >
      <View style={styles.main}>
        <Text style={styles.name} numberOfLines={1}>
          {client.name ?? 'No client name'}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {client.invoices.length} invoice{client.invoices.length === 1 ? '' : 's'} · last {formatDate(client.latest.createdAt)}
        </Text>
      </View>
      <View style={styles.side}>
        <Text style={styles.paid}>{formatUsdMicros(client.paidMicros.toString())} paid</Text>
        <StatusText label={status.label} tone={status.tone} />
      </View>
    </Pressable>
  )
}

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
  name: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.text3, fontSize: 13 },
  side: { alignItems: 'flex-end', gap: 6 },
  paid: { color: colors.text2, fontSize: 13, fontWeight: '500' },
})
