'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { filterHistory, type PeriodFilter, type StatusFilter } from '@/lib/accounting';
import { formatFiat, formatUsdMicros } from '@/lib/format';
import type { HistoryItem } from '@/lib/types';

const PAGE = 20;

const BADGE: Record<HistoryItem['status'], string> = { pending: 'Due', paid: 'Paid', cancelled: 'Cancelled' };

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

  const router = useRouter();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const busy = cancelling || refreshing;

  function askCancel(id: string | null) {
    setConfirming(id);
    setCancelError(null);
  }

  async function cancel(id: string) {
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await fetch(`/api/invoices/${id}/cancel`, { method: 'POST' });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setCancelError(json.error || 'Could not cancel the invoice. Try again.');
        if (res.status === 409) startRefresh(() => router.refresh());
        return;
      }
      // Keep the row as it is until the refreshed list arrives.
      startRefresh(() => {
        setConfirming(null);
        router.refresh();
      });
    } catch {
      setCancelError('Could not reach the server. Check your connection and try again.');
    } finally {
      setCancelling(false);
    }
  }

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
            <li key={item.id} className={item.status === 'cancelled' ? 'row is-cancelled' : 'row'}>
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
                <span className={item.status === 'paid' ? 'badge badge-ink' : 'badge'}>{BADGE[item.status]}</span>
                {item.status === 'paid' && (
                  <a className="row-receipt" href={`/api/invoices/${item.id}/receipt`} download>
                    Receipt
                  </a>
                )}
                {item.status === 'pending' && confirming !== item.id && (
                  <button type="button" className="row-receipt" onClick={() => askCancel(item.id)}>
                    Cancel
                  </button>
                )}
              </div>
              {item.status === 'pending' && confirming === item.id && (
                <div className="row-confirm">
                  <p>
                    Cancel this invoice? Its link stops taking payments.
                    {cancelError && <span className="row-confirm-error">{cancelError}</span>}
                  </p>
                  <div className="row-confirm-actions">
                    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => askCancel(null)}>
                      Keep it
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => cancel(item.id)}>
                      {busy ? 'Cancelling' : 'Cancel invoice'}
                    </button>
                  </div>
                </div>
              )}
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
