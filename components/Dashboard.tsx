'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AccountingSummary from './AccountingSummary';
import DashHead from './DashHead';
import DashTabs from './DashTabs';
import RowMenu from './RowMenu';
import { ArrowIcon, DownloadIcon, FileIcon, ReceiptIcon } from './icons';
import InvoiceHistory from './InvoiceHistory';
import MonthlyChart from './MonthlyChart';
import Notice, { type NoticeData } from './Notice';
import ProfileCard from './ProfileCard';
import TemplateList from './TemplateList';
import { formatFiat } from '@/lib/format';
import { incomeYears } from '@/lib/statement';
import type { HistoryItem, PublicProfile, PublicTemplate } from '@/lib/types';
import { BASE_PATH } from '@/lib/config';

const POLL_MS = 10_000;
/** Every this many polls, also look on-chain (about once a minute). */
const CHAIN_EVERY = 6;

function openedNotice(ids: string[], history: HistoryItem[]): Omit<NoticeData, 'key'> {
  const item = history.find((h) => h.id === ids[0]);
  const who = item?.clientName ?? 'Your client';
  return { title: 'Invoice opened', body: item ? `${who} opened ${item.description}` : `${who} opened an invoice.` };
}

function paidNotice(ids: string[], history: HistoryItem[]): Omit<NoticeData, 'key'> {
  if (ids.length > 1) {
    return { title: `${ids.length} invoices were paid`, body: 'Your totals and list are up to date.' };
  }
  const item = history.find((h) => h.id === ids[0]);
  if (!item) return { title: 'Payment received', body: 'An invoice was just paid.' };
  const amount = formatFiat(item.fiatAmount, item.currency);
  const who = item.clientName ?? 'Your client';
  return { title: 'Payment received', body: `${who} paid ${amount} for ${item.description}` };
}

export default function Dashboard({
  wallet,
  profile,
  history,
  templates,
  appUrl,
  lastName,
  initialQuery = '',
}: {
  wallet: string;
  profile: PublicProfile | null;
  history: HistoryItem[];
  templates: PublicTemplate[];
  appUrl: string;
  /** Name from the newest invoice, to prefill the Pay Me page. */
  lastName: string | null;
  /** Search to start with, e.g. a client's name from the Clients tab. */
  initialQuery?: string;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const clearNotice = useCallback(() => setNotice(null), []);
  const notify = useCallback((n: Omit<NoticeData, 'key'>) => setNotice({ ...n, key: Date.now() }), []);

  // Payments can land while nobody has the invoice open; look on-chain once when the dashboard loads.
  const checkedOnLoad = useRef(false);
  useEffect(() => {
    if (checkedOnLoad.current || !history.some((h) => h.status !== 'paid')) return;
    checkedOnLoad.current = true;
    fetch(`${BASE_PATH}/api/dashboard/refresh`, { method: 'POST' })
      .then((r) => r.json())
      .then((j: { updated?: number }) => {
        if (j.updated) router.refresh();
      })
      .catch(() => undefined);
  }, [history, router]);

  // While the dashboard is open, payments show up on their own.
  const latest = useRef(history);
  useEffect(() => {
    latest.current = history;
  }, [history]);
  const pendingKey = history
    .filter((h) => h.status === 'pending')
    .map((h) => h.id)
    .join(',');
  useEffect(() => {
    if (!pendingKey) return;
    const ids = pendingKey.split(',');
    let polls = 0;
    let busy = false;
    const timer = setInterval(async () => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      polls++;
      try {
        // A client who paid from a wallet app and closed the page leaves nothing to confirm it but the chain.
        if (polls % CHAIN_EVERY === 0) await fetch(`${BASE_PATH}/api/dashboard/refresh`, { method: 'POST' });
        const res = await fetch(`${BASE_PATH}/api/dashboard/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
        if (!res.ok) return;
        const { paid, opened } = (await res.json()) as { paid: string[]; opened: string[] };
        const newlyOpened = opened.filter((id) => latest.current.some((h) => h.id === id && !h.viewedAt));
        if (paid.length > 0) notify(paidNotice(paid, latest.current));
        else if (newlyOpened.length > 0) notify(openedNotice(newlyOpened, latest.current));
        if (paid.length > 0 || newlyOpened.length > 0) router.refresh();
      } catch {
        // offline for a moment: the next poll tries again
      } finally {
        busy = false;
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [pendingKey, router, notify]);

  return (
    <div className="page-quiet">
      <DashHead
        wallet={wallet}
        title={profile?.displayName ?? 'Your invoices'}
        actions={
          <>
            {history.length > 0 && (
              <RowMenu
                label="Downloads"
                tip="Downloads"
                icon={<DownloadIcon />}
                triggerClassName="icon-btn icon-btn-lg"
                items={[
                  ...incomeYears(history)
                    .slice(0, 3)
                    .map((y) => ({
                      label: `Income statement ${y}`,
                      icon: <ReceiptIcon />,
                      href: `/api/dashboard/statement?year=${y}`,
                      download: true,
                    })),
                  { label: 'All invoices, CSV', icon: <FileIcon />, href: '/api/dashboard/export', download: true },
                ]}
              />
            )}
            <Link href="/create" className="btn btn-primary">
              New invoice
              <ArrowIcon />
            </Link>
          </>
        }
      />
      <DashTabs current="invoices" />

      <div className="wrap page-body">
        <AccountingSummary items={history} />
        <div className="app-grid dash-grid">
          <div className="dash-main">
            {history.some((h) => h.status === 'paid') && <MonthlyChart items={history} />}
            <InvoiceHistory items={history} appUrl={appUrl} onNotice={notify} initialQuery={initialQuery} />
          </div>
          <aside className="dash-aside">
            <ProfileCard profile={profile} appUrl={appUrl} suggestedName={lastName} />
            <TemplateList templates={templates} />
          </aside>
        </div>
      </div>
      <Notice notice={notice} onClose={clearNotice} />
    </div>
  );
}
