import type { HistoryItem } from './types'

export interface ClientSummary {
  /** Lower-cased name; empty for invoices sent without a client name. */
  key: string
  /** The name as written on their latest invoice, or null. */
  name: string | null
  invoices: HistoryItem[]
  paidCount: number
  pendingCount: number
  overdueCount: number
  paidMicros: bigint
  outstandingMicros: bigint
  /** Their latest invoice: its currency seeds "New invoice" for this client. */
  latest: HistoryItem
}

/** A client's name as a grouping key: trimmed, single-spaced, lower case. Empty for no name. */
export function clientKey(name: string | null | undefined): string {
  return (name ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

const todayUtc = (now: Date) => now.toISOString().slice(0, 10)

/**
 * Invoices grouped by client, the same way as the website's Clients tab: overdue first, then
 * clients who owe money, then by latest invoice. Cancelled invoices only count as invoices.
 */
export function clientSummaries(items: HistoryItem[], now = new Date()): ClientSummary[] {
  const groups = new Map<string, HistoryItem[]>()
  for (const item of items) {
    const key = clientKey(item.clientName)
    const list = groups.get(key)
    if (list) list.push(item)
    else groups.set(key, [item])
  }

  const zero = BigInt(0)
  const today = todayUtc(now)
  const out: ClientSummary[] = []
  groups.forEach((list, key) => {
    const byDate = [...list].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    const s: ClientSummary = {
      key,
      name: key ? (byDate[0].clientName ?? '').trim().replace(/\s+/g, ' ') : null,
      invoices: byDate,
      paidCount: 0,
      pendingCount: 0,
      overdueCount: 0,
      paidMicros: zero,
      outstandingMicros: zero,
      latest: byDate[0],
    }
    for (const item of byDate) {
      const usd = BigInt(item.usdMicros)
      if (item.status === 'paid') {
        s.paidCount++
        s.paidMicros += usd
      } else if (item.status === 'pending') {
        s.pendingCount++
        s.outstandingMicros += usd
        if (item.dueDate && item.dueDate < today) s.overdueCount++
      }
    }
    out.push(s)
  })

  return out.sort(
    (a, b) =>
      Number(b.overdueCount > 0) - Number(a.overdueCount > 0) ||
      Number(b.outstandingMicros > zero) - Number(a.outstandingMicros > zero) ||
      Date.parse(b.latest.createdAt) - Date.parse(a.latest.createdAt),
  )
}

/** Dashboard totals in micro-dollars at each invoice's locked rate, so currencies add up. */
export function totals(items: HistoryItem[], now = new Date()) {
  const zero = BigInt(0)
  const month = now.toISOString().slice(0, 7)
  let owed = zero
  let paidThisMonth = zero
  let open = 0
  let overdue = 0
  let paid = 0
  const today = todayUtc(now)
  for (const item of items) {
    if (item.status === 'pending') {
      open++
      owed += BigInt(item.usdMicros)
      if (item.dueDate && item.dueDate < today) overdue++
    } else if (item.status === 'paid') {
      paid++
      if ((item.paidAt ?? '').slice(0, 7) === month) paidThisMonth += BigInt(item.usdMicros)
    }
  }
  return { owed, paidThisMonth, open, overdue, paid }
}
