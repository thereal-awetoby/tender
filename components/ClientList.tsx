'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChatIcon, DownloadIcon, FileIcon, FilePlusIcon } from './icons';
import { clientSummaries, daysLabel, isOverdue, reminderText, type ClientSummary } from '@/lib/accounting';
import { BASE_PATH } from '@/lib/config';
import { formatUsdMicros, initials } from '@/lib/format';
import type { HistoryItem } from '@/lib/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

function shortDay(iso: string, now: Date): string {
  const d = new Date(iso);
  const day = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return d.getUTCFullYear() === now.getUTCFullYear() ? day : `${day} ${d.getUTCFullYear()}`;
}

function newInvoiceHref(c: ClientSummary): string {
  const q = new URLSearchParams({ currency: c.latest.currency });
  if (c.name) q.set('client', c.name);
  return `/create?${q.toString()}`;
}

/** Everyone the freelancer has invoiced: what they paid, what they owe, how fast they pay. */
export default function ClientList({ items, appUrl }: { items: HistoryItem[]; appUrl: string }) {
  const now = useMemo(() => new Date(), []);
  const clients = useMemo(() => clientSummaries(items, now), [items, now]);
  const [query, setQuery] = useState('');

  const zero = BigInt(0);
  const named = clients.filter((c) => c.key);
  const owing = clients.filter((c) => c.outstandingMicros > zero);
  const owed = owing.reduce((sum, c) => sum + c.outstandingMicros, zero);
  const overdue = clients.reduce((n, c) => n + c.overdueCount, 0);
  const paidCount = clients.reduce((n, c) => n + c.paidCount, 0);
  const avgDays =
    paidCount > 0 ? clients.reduce((sum, c) => sum + (c.avgDaysToPay ?? 0) * c.paidCount, 0) / paidCount : null;
  const repeat = named.filter((c) => c.invoices > 1).length;

  const q = query.trim().toLowerCase();
  const list = q ? clients.filter((c) => (c.name ?? '').toLowerCase().includes(q)) : clients;

  const cells = [
    { k: 'Clients', v: String(named.length), d: `${repeat} with more than one invoice` },
    {
      k: 'Owed to you',
      v: formatUsdMicros(owed),
      d: `${plural(owing.length, 'client')}${overdue > 0 ? `, ${overdue} overdue` : ''}`,
    },
    { k: 'Usually paid in', v: avgDays != null ? daysLabel(avgDays) : '–', d: 'From sending to payment' },
  ];

  return (
    <>
      <section aria-label="Client totals" className="accounting">
        <div className="stats stats-3">
          {cells.map((c) => (
            <div key={c.k} className="stat">
              <div className="k">{c.k}</div>
              <div className="v">{c.v}</div>
              <div className="d">{c.d}</div>
            </div>
          ))}
        </div>
        <p className="note">In US dollars, at each invoice&apos;s locked value.</p>
      </section>

      <section className="card clients">
        <div className="card-head">
          <h2 className="card-title">Clients</h2>
          <span className="count">{list.length === clients.length ? clients.length : `${list.length} of ${clients.length}`}</span>
        </div>

        {clients.length > 4 && (
          <div className="filters">
            <input
              className="input input-sm search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search clients"
              aria-label="Search clients"
            />
          </div>
        )}

        {clients.length === 0 ? (
          <div className="empty-inline">
            <p>Clients show up here once you send invoices with a client name.</p>
            <Link href="/create" className="btn btn-primary btn-sm">
              Create invoice
            </Link>
          </div>
        ) : list.length === 0 ? (
          <div className="empty-inline">
            <p>No client matches &ldquo;{query.trim()}&rdquo;.</p>
          </div>
        ) : (
          <ul className="rows">
            {list.map((c) => {
              const name = c.name ?? 'No client name';
              const unpaid = c.oldestUnpaid;
              const remind = unpaid
                ? `https://wa.me/?text=${encodeURIComponent(reminderText(unpaid, isOverdue(unpaid, now), `${appUrl}/pay/${unpaid.id}`))}`
                : null;
              const sub = [
                plural(c.invoices, 'invoice'),
                `last ${shortDay(c.latest.createdAt, now)}`,
                c.avgDaysToPay != null ? `pays in ${daysLabel(c.avgDaysToPay).toLowerCase()}` : null,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <li key={c.key || '-'} className="row client-row">
                  <div className="row-main client-main">
                    <span className="avatar avatar-sm" aria-hidden="true">
                      {c.name ? initials(c.name) : '–'}
                    </span>
                    <div className="client-text">
                      <p className="row-title">{name}</p>
                      <p className="row-sub">
                        {c.overdueCount > 0 && (
                          <>
                            <span className="status status-overdue">{c.overdueCount} overdue</span>
                            {' · '}
                          </>
                        )}
                        {sub}
                      </p>
                    </div>
                  </div>
                  <div className="row-amt">
                    <p className="mono">{formatUsdMicros(c.billedMicros)}</p>
                    <p className="row-sub mono">
                      {c.outstandingMicros > zero
                        ? `${formatUsdMicros(c.outstandingMicros)} owed`
                        : c.paidCount > 0
                          ? 'All paid'
                          : 'Cancelled'}
                    </p>
                  </div>
                  <div className="row-end client-actions">
                    {remind && (
                      <a
                        className="icon-btn icon-btn-sm"
                        href={remind}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Remind ${name} on WhatsApp`}
                        data-tip="Remind"
                      >
                        <ChatIcon />
                      </a>
                    )}
                    {c.name && (
                      <Link
                        className="icon-btn icon-btn-sm"
                        href={`/dashboard?q=${encodeURIComponent(c.name)}`}
                        aria-label={`Invoices for ${name}`}
                        data-tip="Invoices"
                      >
                        <FileIcon />
                      </Link>
                    )}
                    {c.name && (
                      <a
                        className="icon-btn icon-btn-sm"
                        href={`${BASE_PATH}/api/dashboard/statement?client=${encodeURIComponent(c.name)}`}
                        download
                        aria-label={`Statement for ${name}, PDF`}
                        data-tip="Statement"
                      >
                        <DownloadIcon />
                      </a>
                    )}
                    <Link
                      className="icon-btn icon-btn-sm tip-end"
                      href={newInvoiceHref(c)}
                      aria-label={`New invoice for ${name}`}
                      data-tip="New invoice"
                    >
                      <FilePlusIcon />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
