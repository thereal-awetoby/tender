import type { Metadata } from 'next';
import Link from 'next/link';
import DashHead from '@/components/DashHead';
import DashSignIn from '@/components/DashSignIn';
import DashTabs from '@/components/DashTabs';
import WalletView from '@/components/WalletView';
import { ArrowIcon } from '@/components/icons';
import { getFiatRates } from '@/lib/coingecko';
import type { FiatCurrency } from '@/lib/config';
import { getProfileByWallet, listInvoices } from '@/lib/db';
import { getWalletAssets } from '@/lib/holdings';
import { isFiat } from '@/lib/rates';
import { getSessionWallet } from '@/lib/session';
import { toPublicKey } from '@/lib/solana';
import type { FiatRates, InvoiceRow, ProfileRow, WalletAsset } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Wallet' };

/** The currency to show money in: the profile's, else the one most invoices use. */
function homeCurrency(profile: ProfileRow | null, invoices: InvoiceRow[]): FiatCurrency {
  if (profile?.default_currency) return profile.default_currency;
  const counts = new Map<FiatCurrency, number>();
  for (const i of invoices) counts.set(i.fiat_currency, (counts.get(i.fiat_currency) ?? 0) + 1);
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'USD';
}

export default async function WalletPage({ searchParams }: { searchParams: { in?: string } }) {
  const wallet = getSessionWallet();
  const owner = wallet ? toPublicKey(wallet) : null;
  if (!wallet || !owner) {
    return <DashSignIn title="Your wallet" sub="Your balance in your own currency, and ways to move USDC to a bank." />;
  }

  const [profile, invoices, assets, rates] = await Promise.all([
    getProfileByWallet(wallet).catch((): ProfileRow | null => null),
    listInvoices(wallet, 100).catch((): InvoiceRow[] => []),
    getWalletAssets(owner).catch((): WalletAsset[] | null => null),
    getFiatRates().catch((): FiatRates | null => null),
  ]);
  const asked = (searchParams.in ?? '').toUpperCase();

  return (
    <div className="page-quiet">
      <DashHead
        wallet={wallet}
        title={profile?.display_name ?? 'Your wallet'}
        actions={
          <Link href="/create" className="btn btn-primary">
            New invoice
            <ArrowIcon />
          </Link>
        }
      />
      <DashTabs current="wallet" />
      <div className="wrap page-body dash-body">
        <WalletView
          owner={wallet}
          assets={assets}
          perUsd={rates?.perUsd ?? null}
          initialCurrency={isFiat(asked) ? asked : homeCurrency(profile, invoices)}
        />
      </div>
    </div>
  );
}
