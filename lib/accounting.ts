import { formatDate, formatFiat } from './format';
import type { HistoryItem } from './types';

/** YYYY-MM-DD for today in UTC. */
export function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Today's date in UTC plus `days`, as YYYY-MM-DD. */
export function dueDateIn(days: number, now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days))
    .toISOString()
    .slice(0, 10);
}

/** Unpaid, with a due date that has passed (in UTC). */
export function isOverdue(item: { status: HistoryItem['status']; dueDate: string | null }, now = new Date()): boolean {
  return item.status === 'pending' && !!item.dueDate && item.dueDate < todayUtc(now);
}

/** Totals in micro-dollars at each invoice's locked rate, so mixed currencies add up. */
export interface Totals {
  receivedMicros: bigint;
  receivedCount: number;
  pendingMicros: bigint;
  pendingCount: number;
  overdueCount: number;
  convertedMicros: bigint;
  convertedCount: number;
  monthMicros: bigint;
  monthCount: number;
}

export function totals(items: HistoryItem[], now = new Date()): Totals {
  const zero = BigInt(0);
  const t: Totals = {
    receivedMicros: zero,
    receivedCount: 0,
    pendingMicros: zero,
    pendingCount: 0,
    overdueCount: 0,
    convertedMicros: zero,
    convertedCount: 0,
    monthMicros: zero,
    monthCount: 0,
  };
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  for (const item of items) {
    const usd = BigInt(item.usdMicros);
    if (item.status === 'paid') {
      t.receivedMicros += usd;
      t.receivedCount++;
      if (item.autoConvert) {
        t.convertedMicros += usd;
        t.convertedCount++;
      }
      const paid = new Date(item.paidAt ?? item.createdAt);
      if (paid.getUTCFullYear() === year && paid.getUTCMonth() === month) {
        t.monthMicros += usd;
        t.monthCount++;
      }
    } else if (item.status === 'pending') {
      t.pendingMicros += usd;
      t.pendingCount++;
      if (isOverdue(item, now)) t.overdueCount++;
    }
  }
  return t;
}

export type StatusFilter = 'all' | 'pending' | 'overdue' | 'paid';
export type PeriodFilter = 'all' | 'month' | '30d' | '90d';

const DAY = 24 * 60 * 60 * 1000;

export function filterHistory(
  items: HistoryItem[],
  f: { status: StatusFilter; period: PeriodFilter; query: string },
  now = new Date(),
): HistoryItem[] {
  const q = f.query.trim().toLowerCase();
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const since =
    f.period === 'month'
      ? monthStart
      : f.period === '30d'
        ? now.getTime() - 30 * DAY
        : f.period === '90d'
          ? now.getTime() - 90 * DAY
          : -Infinity;
  return items.filter((i) => {
    if (f.status === 'overdue') {
      if (!isOverdue(i, now)) return false;
    } else if (f.status !== 'all' && i.status !== f.status) return false;
    if (Date.parse(i.createdAt) < since) return false;
    if (q && !`${i.clientName ?? ''} ${i.description} ${i.id}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface MonthTotal {
  /** YYYY-MM */
  key: string;
  short: string;
  long: string;
  micros: bigint;
  count: number;
}

/** Money received in each of the last `months` calendar months (UTC), oldest first, by payment date. */
export function monthlyReceived(items: HistoryItem[], months = 6, now = new Date()): MonthTotal[] {
  const out: MonthTotal[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const m = d.getUTCMonth();
    out.push({
      key: d.toISOString().slice(0, 7),
      short: MONTHS_SHORT[m],
      long: `${MONTHS_LONG[m]} ${d.getUTCFullYear()}`,
      micros: BigInt(0),
      count: 0,
    });
  }
  const byKey = new Map(out.map((m) => [m.key, m]));
  for (const item of items) {
    if (item.status !== 'paid') continue;
    const month = byKey.get(new Date(item.paidAt ?? item.createdAt).toISOString().slice(0, 7));
    if (!month) continue;
    month.micros += BigInt(item.usdMicros);
    month.count++;
  }
  return out;
}

/** A round axis top at or above `max` (1, 2 or 5 times a power of ten) and its midpoint. */
export function axisTicks(max: number): number[] {
  if (!(max > 0)) return [0];
  const pow = 10 ** Math.floor(Math.log10(max));
  const top = [1, 2, 5, 10].map((f) => f * pow).find((v) => v >= max) ?? 10 * pow;
  return [0, top / 2, top];
}

/** A short, polite reminder the freelancer can send as it is. */
export function reminderText(item: HistoryItem, overdue: boolean, url: string): string {
  const hi = item.clientName ? `Hi ${item.clientName}` : 'Hi';
  const what = `invoice ${item.id} from ${item.freelancerName} for ${formatFiat(item.fiatAmount, item.currency)}`;
  const line = item.dueDate
    ? `${hi}, a reminder that ${what} ${overdue ? 'was' : 'is'} due on ${formatDate(item.dueDate)}.`
    : `${hi}, a reminder about ${what}.`;
  return `${line} You can pay it with SOL, USDC or any Solana token here: ${url}`;
}

/** One client across all their invoices, in micro-dollars at each invoice's locked rate. */
export interface ClientSummary {
  /** Lower-cased name; empty for invoices sent without a client name. */
  key: string;
  /** The name as written on their latest invoice. */
  name: string | null;
  invoices: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  billedMicros: bigint;
  paidMicros: bigint;
  outstandingMicros: bigint;
  /** Average days from sending to payment, over paid invoices. */
  avgDaysToPay: number | null;
  /** Their latest invoice: its currency and amount seed "New invoice" for this client. */
  latest: HistoryItem;
  /** Their oldest unpaid invoice, the one a reminder should be about. */
  oldestUnpaid: HistoryItem | null;
}

/** A client's name as a grouping key: trimmed, single-spaced, lower case. Empty for no name. */
export function clientKey(name: string | null | undefined): string {
  return (name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * History grouped by client name (ignoring case and spacing): clients with overdue invoices
 * first, then others who owe money, then by their latest invoice. Cancelled invoices count
 * toward nothing but the invoice total.
 */
export function clientSummaries(items: HistoryItem[], now = new Date()): ClientSummary[] {
  const groups = new Map<string, HistoryItem[]>();
  for (const item of items) {
    const key = clientKey(item.clientName);
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }

  const zero = BigInt(0);
  const out: ClientSummary[] = [];
  groups.forEach((list, key) => {
    const byDate = [...list].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const s: ClientSummary = {
      key,
      name: key ? (byDate[0].clientName ?? '').trim().replace(/\s+/g, ' ') : null,
      invoices: list.length,
      paidCount: 0,
      pendingCount: 0,
      overdueCount: 0,
      billedMicros: zero,
      paidMicros: zero,
      outstandingMicros: zero,
      avgDaysToPay: null,
      latest: byDate[0],
      oldestUnpaid: null,
    };
    let days = 0;
    for (const item of byDate) {
      const usd = BigInt(item.usdMicros);
      if (item.status === 'paid') {
        s.paidCount++;
        s.billedMicros += usd;
        s.paidMicros += usd;
        days += Math.max(0, Date.parse(item.paidAt ?? item.createdAt) - Date.parse(item.createdAt)) / DAY;
      } else if (item.status === 'pending') {
        s.pendingCount++;
        s.billedMicros += usd;
        s.outstandingMicros += usd;
        if (isOverdue(item, now)) s.overdueCount++;
        s.oldestUnpaid = item; // byDate runs newest first, so the last one wins
      }
    }
    if (s.paidCount > 0) s.avgDaysToPay = days / s.paidCount;
    out.push(s);
  });

  return out.sort(
    (a, b) =>
      Number(b.overdueCount > 0) - Number(a.overdueCount > 0) ||
      Number(b.outstandingMicros > zero) - Number(a.outstandingMicros > zero) ||
      Date.parse(b.latest.createdAt) - Date.parse(a.latest.createdAt),
  );
}

/** "Same day", "1 day", "4 days": how long a client usually takes to pay. */
export function daysLabel(days: number): string {
  if (days < 1) return 'Same day';
  const n = Math.round(days);
  return `${n} day${n === 1 ? '' : 's'}`;
}
