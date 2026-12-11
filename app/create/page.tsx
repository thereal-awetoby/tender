import type { Metadata } from 'next';
import CreateInvoiceForm from '@/components/CreateInvoiceForm';
import { getFiatRates } from '@/lib/coingecko';
import { getProfileByWallet, listInvoices, listTemplates, toPublicTemplate } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';
import type { FiatRates, InvoiceRow, ProfileRow, TemplateRow } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'New invoice' };

export default async function CreatePage({ searchParams }: { searchParams: { template?: string } }) {
  const wallet = getSessionWallet();
  const [rates, profile, templates, invoices] = await Promise.all([
    getFiatRates().catch((): FiatRates | null => null), // the form explains the degraded state
    wallet ? getProfileByWallet(wallet).catch((): ProfileRow | null => null) : null,
    wallet ? listTemplates(wallet).catch((): TemplateRow[] => []) : [],
    wallet ? listInvoices(wallet, 200).catch((): InvoiceRow[] => []) : [],
  ]);
  // Earlier clients, newest first, for the client field's suggestions.
  const clientNames = Array.from(
    new Set(invoices.map((i) => i.client_name).filter((n): n is string => !!n)),
  ).slice(0, 30);

  return (
    <div className="page-quiet">
      <header className="wrap page-head">
        <p className="eyebrow">New invoice</p>
        <h1 className="page-title">Create an invoice</h1>
        <p className="page-sub">
          Bill in your own currency. The value locks when you create the invoice and never changes.
        </p>
      </header>
      <div className="wrap page-body">
        <CreateInvoiceForm
          rates={rates}
          signedInWallet={wallet}
          templates={templates.map(toPublicTemplate)}
          profileName={profile?.display_name ?? null}
          initialTemplateId={searchParams.template ?? null}
          clientNames={clientNames}
        />
      </div>
    </div>
  );
}
