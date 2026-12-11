import type { Metadata } from 'next';
import CreateInvoiceForm from '@/components/CreateInvoiceForm';
import type { InvoiceFormValues } from '@/components/InvoiceFormView';
import { getFiatRates } from '@/lib/coingecko';
import { DUE_OPTIONS } from '@/lib/config';
import { isFiat } from '@/lib/rates';
import { getInvoice, getProfileByWallet, listInvoices, listTemplates, toPublicTemplate } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';
import type { FiatRates, InvoiceRow, ProfileRow, TemplateRow } from '@/lib/types';

/** The fields of an earlier invoice, for "Duplicate". Its due choice carries over when it was one of the presets. */
function copyOf(source: InvoiceRow): InvoiceFormValues {
  const days = source.due_date
    ? Math.round((Date.parse(source.due_date) - Date.parse(source.locked_at.slice(0, 10))) / 86_400_000)
    : 0;
  return {
    freelancerName: source.freelancer_name,
    clientName: source.client_name ?? '',
    description: source.description,
    currency: source.fiat_currency,
    amount: String(Number(source.fiat_amount)),
    autoConvert: source.auto_convert,
    dueInDays: DUE_OPTIONS.some((o) => o.days === days) ? days : 0,
  };
}

/** Fields passed in a link: /create?amount=150000&currency=NGN&client=Acme */
function prefillFrom(p: { amount?: string; currency?: string; client?: string }): Partial<InvoiceFormValues> | null {
  const out: Partial<InvoiceFormValues> = {};
  if (p.amount && /^\d{1,12}(\.\d{1,2})?$/.test(p.amount)) out.amount = p.amount;
  if (p.currency && isFiat(p.currency)) out.currency = p.currency;
  const client = p.client?.trim().replace(/\s+/g, ' ');
  if (client) out.clientName = client.slice(0, 80);
  return Object.keys(out).length > 0 ? out : null;
}

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'New invoice' };

export default async function CreatePage({
  searchParams,
}: {
  searchParams: { template?: string; from?: string; amount?: string; currency?: string; client?: string };
}) {
  const wallet = getSessionWallet();
  const [rates, profile, templates, invoices, source] = await Promise.all([
    getFiatRates().catch((): FiatRates | null => null), // the form explains the degraded state
    wallet ? getProfileByWallet(wallet).catch((): ProfileRow | null => null) : null,
    wallet ? listTemplates(wallet).catch((): TemplateRow[] => []) : [],
    wallet ? listInvoices(wallet, 200).catch((): InvoiceRow[] => []) : [],
    wallet && searchParams.from ? getInvoice(searchParams.from).catch((): InvoiceRow | null => null) : null,
  ]);
  // Only the freelancer who sent an invoice can duplicate it.
  const copy = source && source.recipient === wallet ? copyOf(source) : null;
  // Earlier clients, newest first, for the client field's suggestions.
  const clientNames = Array.from(
    new Set(invoices.map((i) => i.client_name).filter((n): n is string => !!n)),
  ).slice(0, 30);

  return (
    <div className="page-quiet">
      <header className="wrap page-head">
        <p className="eyebrow">{copy ? `Copy of ${source?.id}` : 'New invoice'}</p>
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
          initialTemplateId={copy ? null : (searchParams.template ?? null)}
          initialValues={copy}
          prefill={copy ? null : prefillFrom(searchParams)}
          clientNames={clientNames}
        />
      </div>
    </div>
  );
}
