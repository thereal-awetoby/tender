'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import {
  BanIcon,
  ChatIcon,
  ClockIcon,
  CloseIcon,
  CopyIcon,
  DuplicateIcon,
  EyeIcon,
  FileIcon,
  LinkIcon,
  QrIcon,
  ReceiptIcon,
} from './icons';
import ActivityList from './ActivityList';
import QrSheet from './QrSheet';
import type { NoticeData } from './Notice';
import RowMenu, { type MenuItem } from './RowMenu';
import { filterHistory, isOverdue, reminderText, type PeriodFilter, type StatusFilter } from '@/lib/accounting';
import { formatDate, formatFiat, formatUsdMicros } from '@/lib/format';
import type { ActivityEvent, HistoryItem } from '@/lib/types';
import { BASE_PATH } from '@/lib/config';

const PAGE = 20;


const STATUS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Due' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'paid', label: 'Paid' },
];

/**
 * "3 Sep", with the year only when it isn't this year. Takes a timestamp or a YYYY-MM-DD date.
 * No-break spaces keep a date on one line when the note wraps on a phone.
 */
function day(value: string): string {
  const date = value.length === 10 ? value : new Date(value).toISOString().slice(0, 10);
  const full = formatDate(date);
  const shown = date.slice(0, 4) === String(new Date().getUTCFullYear()) ? full.slice(0, full.lastIndexOf(' ')) : full;
  return shown.replace(/ /g, '\u00a0');
}

/** "Northwind Ltd · Due 18 Dec" */
/** The row's status in words, with the class that sets its dot. */
function rowStatus(item: HistoryItem, overdue: boolean): { text: string; kind: string } {
  if (item.status === 'paid') return { text: `Paid ${day(item.paidAt ?? item.createdAt)}`, kind: 'paid' };
  if (item.status === 'cancelled') return { text: 'Cancelled', kind: 'cancelled' };
  if (overdue && item.dueDate) return { text: `Overdue since ${day(item.dueDate)}`, kind: 'overdue' };
  if (item.dueDate) return { text: `Due ${day(item.dueDate)}`, kind: 'due' };
  return { text: `Sent ${day(item.createdAt)}`, kind: 'due' };
}

export default function InvoiceHistory({
  items,
  appUrl,
  onNotice,
  initialQuery = '',
}: {
  items: HistoryItem[];
  appUrl: string;
  onNotice: (notice: Omit<NoticeData, 'key'>) => void;
  initialQuery?: string;
}) {
  const [status, setStatus] = useState<StatusFilter>('all');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [query, setQuery] = useState(initialQuery);
  const [shown, setShown] = useState(PAGE);
  const list = useMemo(() => filterHistory(items, { status, period, query }), [items, status, period, query]);

  const router = useRouter();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const busy = cancelling || refreshing;
  const [qrFor, setQrFor] = useState<HistoryItem | null>(null);
  const [activityOpen, setActivityOpen] = useState<string | null>(null);
  const [activity, setActivity] = useState<Record<string, ActivityEvent[] | 'loading' | 'error'>>({});

  async function showActivity(id: string) {
    setActivityOpen(id);
    if (Array.isArray(activity[id])) return;
    setActivity((a) => ({ ...a, [id]: 'loading' }));
    try {
      const res = await fetch(`${BASE_PATH}/api/invoices/${id}/activity`, { cache: 'no-store' });
      const json = (await res.json()) as { events?: ActivityEvent[] };
      setActivity((a) => ({ ...a, [id]: res.ok && json.events ? json.events : 'error' }));
    } catch {
      setActivity((a) => ({ ...a, [id]: 'error' }));
    }
  }

  function askCancel(id: string | null) {
    setConfirming(id);
    setCancelError(null);
  }

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      onNotice({ title: done });
    } catch {
      onNotice({ title: 'Copying is blocked in this browser', body: text });
    }
  }

  function menu(item: HistoryItem, overdue: boolean): MenuItem[] {
    const url = `${appUrl}/pay/${item.id}`;
    const list: MenuItem[] = [];
    if (item.status === 'pending') {
      const reminder = reminderText(item, overdue, url);
      list.push(
        {
          label: 'Remind on WhatsApp',
          icon: <ChatIcon />,
          href: `https://wa.me/?text=${encodeURIComponent(reminder)}`,
          newTab: true,
        },
        { label: 'Copy reminder', icon: <CopyIcon />, onSelect: () => copy(reminder, 'Reminder copied') },
      );
    }
    if (item.status === 'paid') {
      list.push({ label: 'Receipt', icon: <ReceiptIcon />, href: `/api/invoices/${item.id}/receipt`, download: true });
    }
    if (item.status !== 'cancelled') {
      list.push({ label: 'Invoice PDF', icon: <FileIcon />, href: `/api/invoices/${item.id}/pdf`, download: true });
    }
    if (item.status === 'pending') {
      list.push({ label: 'Show QR code', icon: <QrIcon />, onSelect: () => setQrFor(item) });
    }
    list.push(
      { label: 'Activity', icon: <ClockIcon />, onSelect: () => void showActivity(item.id) },
      { label: 'Copy link', icon: <LinkIcon />, onSelect: () => copy(url, 'Link copied') },
      { label: 'Duplicate', icon: <DuplicateIcon />, href: `/create?from=${item.id}` },
    );
    if (item.status === 'pending') {
      list.push({ label: 'Cancel invoice', icon: <BanIcon />, onSelect: () => askCancel(item.id), separate: true });
    }
    return list;
  }

  async function cancel(id: string) {
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/invoices/${id}/cancel`, { method: 'POST' });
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
          {list.slice(0, shown).map((item) => {
            const overdue = isOverdue(item);
            const status = rowStatus(item, overdue);
            return (
              <li key={item.id} className={item.status === 'cancelled' ? 'row is-cancelled' : 'row'}>
                <div className="row-main">
                  <Link href={`/pay/${item.id}`} className="row-link">
                    {item.description}
                  </Link>
                  <p className="row-sub">
                    <span className={`status status-${status.kind}`}>{status.text}</span>
                    {item.status === 'pending' && item.viewedAt && (
                      // The no-break space keeps the icon on the same line as the date.
                      <span className="opened" title="Opened by your client">
                        {'\u00a0'}
                        <EyeIcon size={14} />
                        <span className="sr-only">, opened by your client</span>
                      </span>
                    )}
                    {' · '}
                    {item.clientName ?? 'No client named'}
                  </p>
                </div>
                <div className="row-amt">
                  <p className="mono">{formatFiat(item.fiatAmount, item.currency)}</p>
                  {item.currency !== 'USD' && <p className="row-sub mono">{formatUsdMicros(item.usdMicros)}</p>}
                </div>
                <div className="row-end">
                  <RowMenu items={menu(item, overdue)} label={`Actions for ${item.description}`} />
                </div>
                {activityOpen === item.id && (
                  <div className="row-activity">
                    <div className="row-activity-head">
                      <span>Activity</span>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm icon-btn-quiet"
                        aria-label="Close activity"
                        onClick={() => setActivityOpen(null)}
                      >
                        <CloseIcon size={16} />
                      </button>
                    </div>
                    {activity[item.id] === 'loading' || activity[item.id] === undefined ? (
                      <p className="hint-line">Loading</p>
                    ) : activity[item.id] === 'error' ? (
                      <p className="hint-line">Could not load the activity. Try again.</p>
                    ) : (
                      <ActivityList events={activity[item.id] as ActivityEvent[]} />
                    )}
                  </div>
                )}
                {item.status === 'pending' && confirming === item.id && (
                  <div className="row-confirm">
                    <p>
                      Cancel this invoice? Its link stops taking payments.
                      {cancelError && <span className="row-confirm-error">{cancelError}</span>}
                    </p>
                    <div className="row-confirm-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={busy}
                        onClick={() => askCancel(null)}
                      >
                        Keep it
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busy}
                        onClick={() => cancel(item.id)}
                      >
                        {busy ? 'Cancelling' : 'Cancel invoice'}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {list.length > shown && (
        <button type="button" className="btn btn-ghost btn-sm btn-block more" onClick={() => setShown((n) => n + PAGE)}>
          Show more
        </button>
      )}
      {qrFor && (
        <QrSheet
          url={`${appUrl}/pay/${qrFor.id}`}
          amount={formatFiat(qrFor.fiatAmount, qrFor.currency)}
          title={qrFor.description}
          onClose={() => setQrFor(null)}
        />
      )}
    </section>
  );
}
