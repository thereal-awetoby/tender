'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import AccountingSummary from './AccountingSummary';
import { ArrowIcon } from './icons';
import InvoiceHistory from './InvoiceHistory';
import MonthlyChart from './MonthlyChart';
import ProfileCard from './ProfileCard';
import TemplateList from './TemplateList';
import { shortAddress } from '@/lib/format';
import type { HistoryItem, PublicProfile, PublicTemplate } from '@/lib/types';

export default function Dashboard({
  wallet,
  profile,
  history,
  templates,
  appUrl,
  lastName,
}: {
  wallet: string;
  profile: PublicProfile | null;
  history: HistoryItem[];
  templates: PublicTemplate[];
  appUrl: string;
  /** Name from the newest invoice, to prefill the Pay Me page. */
  lastName: string | null;
}) {
  const router = useRouter();

  // Payments can land while nobody has the invoice open; check once when the dashboard loads.
  useEffect(() => {
    if (!history.some((h) => h.status !== 'paid')) return;
    fetch('/api/dashboard/refresh', { method: 'POST' })
      .then((r) => r.json())
      .then((j: { updated?: number }) => {
        if (j.updated) router.refresh();
      })
      .catch(() => undefined);
  }, [history, router]);

  async function signOut() {
    await fetch('/api/auth/signout', { method: 'POST' }).catch(() => undefined);
    router.refresh();
  }

  return (
    <div className="page-quiet">
      <header className="wrap page-head dash-head">
        <div>
          <p className="eyebrow">Dashboard</p>
          <h1 className="page-title">{profile?.displayName ?? 'Your invoices'}</h1>
          <p className="page-sub">
            Signed in as <span className="code">{shortAddress(wallet)}</span>
            <span className="sep">·</span>
            <button type="button" className="text-btn" onClick={signOut}>
              Sign out
            </button>
          </p>
        </div>
        <div className="dash-actions">
          {history.length > 0 && (
            <a href="/api/dashboard/export" className="btn btn-ghost" download>
              Export CSV
            </a>
          )}
          <Link href="/create" className="btn btn-primary">
            New invoice
            <ArrowIcon />
          </Link>
        </div>
      </header>

      <div className="wrap page-body">
        <AccountingSummary items={history} />
        <div className="app-grid dash-grid">
          <div className="dash-main">
            {history.some((h) => h.status === 'paid') && <MonthlyChart items={history} />}
            <InvoiceHistory items={history} />
          </div>
          <aside className="dash-aside">
            <ProfileCard profile={profile} appUrl={appUrl} suggestedName={lastName} />
            <TemplateList templates={templates} />
          </aside>
        </div>
      </div>
    </div>
  );
}
