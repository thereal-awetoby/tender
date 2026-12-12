import { useQuery } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { View } from 'react-native'
import { getMyInvoices } from '../src/api'
import { InvoiceRow, listStyle } from '../src/components/InvoiceRow'
import { Button, Card, Loading, Notice, Row, Screen, TopBar, Txt } from '../src/components/ui'
import { clientSummaries } from '../src/clients'
import { friendlyError } from '../src/errors'
import { formatUsdMicros } from '../src/format'
import { useSession } from '../src/session'

/** One client: what they've paid, what they owe, their invoices, and a new invoice for them. */
export default function ClientScreen() {
  const { key = '' } = useLocalSearchParams<{ key: string }>()
  const { wallet, signedIn } = useSession()
  const q = useQuery({ queryKey: ['my-invoices', wallet], queryFn: getMyInvoices, enabled: signedIn })
  const client = useMemo(
    () => clientSummaries(q.data?.invoices ?? []).find((c) => c.key === key) ?? null,
    [q.data, key],
  )

  if (!client) {
    return (
      <Screen>
        <TopBar title="Client" />
        {q.isLoading ? <Loading /> : q.error ? <Notice strong>{friendlyError(q.error)}</Notice> : <Notice>This client has no invoices.</Notice>}
      </Screen>
    )
  }

  const name = client.name ?? 'No client name'
  return (
    <Screen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      footer={
        <Button
          title={client.name ? `New invoice for ${client.name}` : 'New invoice'}
          icon="plus"
          onPress={() =>
            router.push({
              pathname: '/new',
              params: { client: client.name ?? '', currency: client.latest.currency },
            })
          }
        />
      }
    >
      <TopBar title={name} />
      <Card>
        <Row label="Paid" value={formatUsdMicros(client.paidMicros.toString())} />
        <Row label="Owed" value={formatUsdMicros(client.outstandingMicros.toString())} />
        <Row label="Overdue invoices" value={String(client.overdueCount)} />
        <Row label="Invoices" value={String(client.invoices.length)} />
        <Txt variant="small">Dollar values are locked on each invoice's day.</Txt>
      </Card>
      <View style={listStyle}>
        {client.invoices.map((inv) => (
          <InvoiceRow key={inv.id} invoice={inv} showClient={false} />
        ))}
      </View>
    </Screen>
  )
}
