import { totals } from '@/lib/accounting';
import { formatUsdMicros } from '@/lib/format';
import type { HistoryItem } from '@/lib/types';

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export default function AccountingSummary({ items, now }: { items: HistoryItem[]; now?: Date }) {
  const t = totals(items, now);
  const month = (now ?? new Date()).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' });
  const cells = [
    { k: 'Received', v: formatUsdMicros(t.receivedMicros), d: plural(t.receivedCount, 'paid invoice') },
    {
      k: 'Pending',
      v: formatUsdMicros(t.pendingMicros),
      d: `${plural(t.pendingCount, 'invoice')} due${t.overdueCount > 0 ? `, ${t.overdueCount} overdue` : ''}`,
    },
    { k: 'Converted to USDC', v: formatUsdMicros(t.convertedMicros), d: plural(t.convertedCount, 'payment') },
    { k: `Received in ${month}`, v: formatUsdMicros(t.monthMicros), d: plural(t.monthCount, 'payment') },
  ];
  return (
    <section aria-label="Accounting" className="accounting">
      <div className="stats">
        {cells.map((c) => (
          <div key={c.k} className="stat">
            <div className="k">{c.k}</div>
            <div className="v">{c.v}</div>
            <div className="d">{c.d}</div>
          </div>
        ))}
      </div>
      <p className="note">Totals are in US dollars at each invoice&apos;s locked value, so every currency adds up.</p>
    </section>
  );
}
