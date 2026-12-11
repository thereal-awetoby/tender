import type { Metadata } from 'next';
import Dashboard from '@/components/Dashboard';
import SignIn from '@/components/SignIn';
import { APP_URL } from '@/lib/config';
import { getProfileByWallet, listInvoices, listTemplates, toHistoryItem, toPublicProfile, toPublicTemplate } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const wallet = getSessionWallet();

  if (!wallet) {
    return (
      <div className="page-quiet">
        <header className="wrap page-head">
          <p className="eyebrow">Dashboard</p>
          <h1 className="page-title">Your invoices</h1>
          <p className="page-sub">History, totals, templates and your Pay Me page, for the wallet you get paid to.</p>
        </header>
        <div className="wrap page-body">
          <div className="signin-wrap">
            <SignIn />
          </div>
        </div>
      </div>
    );
  }

  const [profile, invoices, templates] = await Promise.all([
    getProfileByWallet(wallet),
    listInvoices(wallet),
    listTemplates(wallet),
  ]);

  return (
    <Dashboard
      wallet={wallet}
      profile={profile ? toPublicProfile(profile) : null}
      history={invoices.map(toHistoryItem)}
      templates={templates.map(toPublicTemplate)}
      appUrl={APP_URL}
      lastName={invoices[0]?.freelancer_name ?? null}
    />
  );
}
