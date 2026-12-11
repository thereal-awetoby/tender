import { clientKey, isOverdue } from './accounting';
import type { FiatCurrency } from './config';
import { parseUnits, formatUnits } from './rate-lock';
import type { HistoryItem } from './types';

/** One invoice on a statement. */
export interface StatementLine {
  id: string;
  /** When it was paid (income statements) or sent (client statements). */
  date: string;
  client: string | null;
  description: string;
  currency: FiatCurrency;
  fiatAmount: string;
  usdMicros: string;
  status: 'paid' | 'pending' | 'overdue';
  dueDate: string | null;
  paidAt: string | null;
}

const year = (iso: string) => new Date(iso).getUTCFullYear();

function line(item: HistoryItem, date: string, now: Date): StatementLine {
  return {
    id: item.id,
    date,
    client: item.clientName,
    description: item.description,
    currency: item.currency,
    fiatAmount: item.fiatAmount,
    usdMicros: item.usdMicros,
    status: item.status === 'paid' ? 'paid' : isOverdue(item, now) ? 'overdue' : 'pending',
    dueDate: item.dueDate,
    paidAt: item.paidAt,
  };
}

/** Years with at least one payment, newest first. */
export function incomeYears(items: HistoryItem[]): number[] {
  const years = new Set<number>();
  for (const i of items) if (i.status === 'paid' && i.paidAt) years.add(year(i.paidAt));
  return Array.from(years).sort((a, b) => b - a);
}

/** Invoices paid during a calendar year (UTC), in the order they were paid. */
export function incomeLines(items: HistoryItem[], y: number, now = new Date()): StatementLine[] {
  return items
    .filter((i) => i.status === 'paid' && i.paidAt && year(i.paidAt) === y)
    .map((i) => line(i, i.paidAt as string, now))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

/** Every invoice sent to one client, cancelled ones left out, oldest first. */
export function clientLines(items: HistoryItem[], key: string, now = new Date()): StatementLine[] {
  return items
    .filter((i) => i.status !== 'cancelled' && key !== '' && clientKey(i.clientName) === key)
    .map((i) => line(i, i.createdAt, now))
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

/** Face value per invoice currency, e.g. NGN 1,350,000.00 and USD 400.00, largest count first. */
export function faceTotals(lines: StatementLine[]): { currency: FiatCurrency; amount: string; count: number }[] {
  const sums = new Map<FiatCurrency, { cents: bigint; count: number }>();
  for (const l of lines) {
    const s = sums.get(l.currency) ?? { cents: BigInt(0), count: 0 };
    s.cents += parseUnits(l.fiatAmount, 2);
    s.count += 1;
    sums.set(l.currency, s);
  }
  return Array.from(sums.entries())
    .map(([currency, s]) => ({ currency, amount: formatUnits(s.cents, 2), count: s.count }))
    .sort((a, b) => b.count - a.count || a.currency.localeCompare(b.currency));
}

/** Total of locked dollar values, in micros, for lines matching `keep`. */
export function usdTotal(lines: StatementLine[], keep: (l: StatementLine) => boolean = () => true): bigint {
  return lines.filter(keep).reduce((sum, l) => sum + BigInt(l.usdMicros), BigInt(0));
}

/** A file-name-safe slug of a client's name. */
export function slug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_]+/g, '-')
      .slice(0, 40) || 'client'
  );
}
