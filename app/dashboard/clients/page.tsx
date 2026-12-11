import type { Metadata } from 'next';
import Link from 'next/link';
import ClientList from '@/components/ClientList';
import DashHead from '@/components/DashHead';
import DashSignIn from '@/components/DashSignIn';
import DashTabs from '@/components/DashTabs';
import { ArrowIcon } from '@/components/icons';
import { APP_URL } from '@/lib/config';
import { getProfileByWallet, listInvoices, toHistoryItem } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Clients' };

export default async function ClientsPage() {
  const wallet = getSessionWallet();
  if (!wallet) {
    return <DashSignIn title="Your clients" sub="What each client has paid, what they owe and how fast they pay." />;
  }

  const [profile, invoices] = await Promise.all([getProfileByWallet(wallet), listInvoices(wallet)]);

  return (
    <div className="page-quiet">
      <DashHead
        wallet={wallet}
        title={profile?.display_name ?? 'Your clients'}
        actions={
          <Link href="/create" className="btn btn-primary">
            New invoice
            <ArrowIcon />
          </Link>
        }
      />
      <DashTabs current="clients" />
      <div className="wrap page-body dash-body">
        <ClientList items={invoices.map(toHistoryItem)} appUrl={APP_URL} />
      </div>
    </div>
  );
}
