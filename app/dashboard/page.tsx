import type { Metadata } from 'next';
import Dashboard from '@/components/Dashboard';
import DashSignIn from '@/components/DashSignIn';
import { APP_URL } from '@/lib/config';
import { getProfileByWallet, listInvoices, listTemplates, toHistoryItem, toPublicProfile, toPublicTemplate } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage({ searchParams }: { searchParams: { q?: string } }) {
  const wallet = getSessionWallet();

  if (!wallet) {
    return (
      <DashSignIn
        title="Your invoices"
        sub="History, totals, clients, templates and your Pay Me page, for the wallet you get paid to."
      />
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
      initialQuery={(searchParams.q ?? '').slice(0, 80)}
    />
  );
}
