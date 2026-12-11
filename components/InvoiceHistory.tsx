'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { filterHistory, type PeriodFilter, type StatusFilter } from '@/lib/accounting';
import { formatFiat, formatUsdMicros } from '@/lib/format';
import type { HistoryItem } from '@/lib/types';

const PAGE = 20;

const STATUS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Due' },
  { value: 'paid', label: 'Paid' },
];

function day(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export default function InvoiceHistory({ items }: { items: HistoryItem[] }) {
  const [status, setStatus] = useState<StatusFilter>('all');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const list = useMemo(() => filterHistory(items, { status, period, query }), [items, status, period, query]);

  return (
    <section className="card history">
      <div className="card-head">
        <h2 className="card-title">Invoices</h2>
        <span className="count">{list.length === items.length ? items.length : `${list.length} of ${items.length}`}</span>
      </div>

      {items.length > 0 && (
        <div className="filters">
          <div className="seg" role="group" aria-label="Status">
            {STATUS.map((s) => (
              <button
                key={s.value}
                type="button"
                className={status === s.value ? 'on' : undefined}
                aria-pressed={status === s.value}
                onClick={() => {
                  setStatus(s.value);
                  setShown(PAGE);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
          <select
            className="select"
            value={period}
            aria-label="Period"
            onChange={(e) => {
              setPeriod(e.target.value as PeriodFilter);
              setShown(PAGE);
            }}
          >
            <option value="all">All time</option>
            <option value="month">This month</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>
          <input
            className="input input-sm search"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(PAGE);
            }}
            placeholder="Search invoices"
            aria-label="Search invoices"
          />
        </div>
      )}

      {items.length === 0 ? (
        <div className="empty-inline">
          <p>No invoices yet. The first one takes a minute.</p>
          <Link href="/create" className="btn btn-primary btn-sm">
            Create invoice
          </Link>
        </div>
      ) : list.length === 0 ? (
        <div className="empty-inline">
          <p>No invoices match these filters.</p>
        </div>
      ) : (
        <ul className="rows">
          {list.slice(0, shown).map((item) => (
            <li key={item.id} className="row">
              <div className="row-main">
                <Link href={`/pay/${item.id}`} className="row-link">
                  {item.description}
                </Link>
                <p className="row-sub">
                  {item.clientName ?? 'No client named'} · {day(item.createdAt)}
                </p>
              </div>
              <div className="row-amt">
                <p className="mono">{formatFiat(item.fiatAmount, item.currency)}</p>
                {item.currency !== 'USD' && <p className="row-sub mono">{formatUsdMicros(item.usdMicros)}</p>}
              </div>
              <div className="row-end">
                <span className={item.status === 'paid' ? 'badge badge-ink' : 'badge'}>
                  {item.status === 'paid' ? 'Paid' : item.status === 'pending' ? 'Due' : 'Closed'}
                </span>
                {item.status === 'paid' && (
                  <a className="row-receipt" href={`/api/invoices/${item.id}/receipt`} download>
                    Receipt
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {list.length > shown && (
        <button type="button" className="btn btn-ghost btn-sm btn-block more" onClick={() => setShown((n) => n + PAGE)}>
          Show more
        </button>
      )}
    </section>
  );
}
