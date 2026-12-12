import 'server-only';
import { getOpenQuotesFor, getRecentQuotes, markPaid } from './db';
import { notifyPaid } from './push';
import { findPayment } from './solana-pay';
import type { InvoiceRow, QuoteRow } from './types';

/** A signed payment can land some time after its quote; look back one day. */
const LOOKBACK_MS = 24 * 60 * 60 * 1000;

const since = () => new Date(Date.now() - LOOKBACK_MS).toISOString();

/**
 * Checks the chain for one unpaid invoice. Returns true if it is paid. Cancelled invoices are
 * checked too: a payment signed before the cancel can still land.
 */
export async function confirmInvoice(invoice: InvoiceRow): Promise<boolean> {
  if (invoice.status === 'paid') return true;
  for (const quote of await getRecentQuotes(invoice.id, since())) {
    const signature = await findPayment(quote, invoice.recipient).catch(() => null);
    if (signature) {
      if (await markPaid(invoice.id, quote.id, signature)) await notifyPaid(invoice);
      return true;
    }
  }
  return false;
}

/** Same check for a freelancer's unpaid invoices at once. Returns how many became paid. */
export async function confirmMany(invoices: InvoiceRow[], max = 10): Promise<number> {
  const unpaid = invoices.filter((i) => i.status !== 'paid');
  const quotes = await getOpenQuotesFor(
    unpaid.map((i) => i.id),
    since(),
  );
  const byInvoice = new Map<string, QuoteRow[]>();
  for (const q of quotes) {
    const list = byInvoice.get(q.invoice_id) ?? [];
    list.push(q);
    byInvoice.set(q.invoice_id, list);
  }
  const targets = unpaid.filter((i) => byInvoice.has(i.id)).slice(0, max);
  let updated = 0;
  await Promise.all(
    targets.map(async (invoice) => {
      for (const quote of (byInvoice.get(invoice.id) ?? []).slice(0, 3)) {
        const signature = await findPayment(quote, invoice.recipient).catch(() => null);
        if (signature) {
          if (await markPaid(invoice.id, quote.id, signature)) {
            updated++;
            await notifyPaid(invoice);
          }
          return;
        }
      }
    }),
  );
  return updated;
}
