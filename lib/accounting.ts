import type { HistoryItem } from './types';

/** Totals in micro-dollars at each invoice's locked rate, so mixed currencies add up. */
export interface Totals {
  receivedMicros: bigint;
  receivedCount: number;
  pendingMicros: bigint;
  pendingCount: number;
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
    }
  }
  return t;
}

export type StatusFilter = 'all' | 'pending' | 'paid';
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
    if (f.status !== 'all' && i.status !== f.status) return false;
    if (Date.parse(i.createdAt) < since) return false;
    if (q && !`${i.clientName ?? ''} ${i.description} ${i.id}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
