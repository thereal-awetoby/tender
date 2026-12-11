import { formatFiat, formatTokenDisplay, formatUsdMicros } from './format';
import type { ActivityEvent, InvoiceRow, QuoteRow } from './types';

const MAX_TRIES = 8;

/**
 * What happened to an invoice, oldest first: sent, opened, each token the client picked (a price
 * lock), paid or cancelled. Only the newest price locks are listed.
 */
export function activityFor(invoice: InvoiceRow, quotes: QuoteRow[]): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  const amount = formatFiat(String(invoice.fiat_amount), invoice.fiat_currency);
  events.push({
    kind: 'created',
    at: invoice.created_at,
    text:
      invoice.fiat_currency === 'USD'
        ? `Sent for ${amount}`
        : `Sent for ${amount}, locked at ${formatUsdMicros(String(invoice.usd_micros))}`,
  });
  if (invoice.viewed_at) events.push({ kind: 'opened', at: invoice.viewed_at, text: 'Client opened the link' });

  const tries = quotes
    .filter((q) => q.id !== invoice.paid_quote_id)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .slice(-MAX_TRIES);
  for (const q of tries) {
    events.push({
      kind: 'quoted',
      at: q.created_at,
      text: `Client picked ${q.symbol}: ${formatTokenDisplay(q.amount_raw, q.decimals, q.symbol)} ${q.symbol}`,
    });
  }

  if (invoice.status === 'paid') {
    const q = quotes.find((x) => x.id === invoice.paid_quote_id);
    const converted = q && q.auto_convert && q.mint !== q.receive_mint;
    events.push({
      kind: 'paid',
      at: invoice.paid_at,
      text: q
        ? `Paid with ${formatTokenDisplay(q.amount_raw, q.decimals, q.symbol)} ${q.symbol}${converted ? ', received as USDC' : ''}`
        : 'Paid',
      href: invoice.paid_signature ? `https://solscan.io/tx/${invoice.paid_signature}` : null,
    });
  }
  if (invoice.status === 'cancelled') {
    events.push({ kind: 'cancelled', at: null, text: 'Cancelled. The link stopped taking payments.' });
  }

  return events.sort((a, b) =>
    a.at && b.at ? Date.parse(a.at) - Date.parse(b.at) : a.at ? -1 : b.at ? 1 : 0,
  );
}
