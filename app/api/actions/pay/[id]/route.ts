import type { NextRequest } from 'next/server';
import { actionError, actionJson, actionOptions } from '@/lib/actions';
import { APP_URL, SOL_MINT, USDC_MINT, USDT_MINT } from '@/lib/config';
import { getInvoice, getQuote } from '@/lib/db';
import { formatTokenDisplay, formatUsdMicros, formatUtc } from '@/lib/format';
import { createQuote, QuoteError } from '@/lib/quote';
import { buildPaymentTransaction, PaymentBuildError } from '@/lib/solana-pay';
import { toPublicKey } from '@/lib/solana';
import type { InvoiceRow } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const ICON = `${APP_URL}/blink.png`;

const BUTTONS = [
  { label: 'Pay with SOL', mint: SOL_MINT },
  { label: 'Pay with USDC', mint: USDC_MINT },
  { label: 'Pay with USDT', mint: USDT_MINT },
];

function money(invoice: InvoiceRow): string {
  const symbol = { USD: '$', NGN: '₦', EUR: '€', GBP: '£' }[invoice.fiat_currency];
  const n = Number(invoice.fiat_amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbol}${n}`;
}

/** A Blink for an invoice: the client picks a token and signs in any Blink-aware wallet or app. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const invoice = await getInvoice(params.id).catch(() => null);
  if (!invoice) return actionError('Invoice not found.', 404);

  const base = {
    type: 'action',
    icon: ICON,
    title: `${money(invoice)} to ${invoice.freelancer_name}`,
  };

  if (invoice.status !== 'pending') {
    const paid = invoice.status === 'paid';
    return actionJson({
      ...base,
      description: paid ? `Paid. ${invoice.description}` : 'This invoice was cancelled.',
      label: paid ? 'Paid' : 'Cancelled',
      disabled: true,
    });
  }

  const href = (mint: string) => `/api/actions/pay/${invoice.id}?token=${mint}`;
  const locked =
    invoice.fiat_currency === 'USD'
      ? `Locked ${formatUtc(invoice.locked_at)}.`
      : `Value locked at ${formatUsdMicros(String(invoice.usd_micros))} on ${formatUtc(invoice.locked_at)}.`;
  return actionJson({
    ...base,
    description: `${invoice.description}. ${locked} Pick a token and the amount is held for 5 minutes. Prices by CoinGecko API.`,
    label: 'Pay',
    links: {
      actions: [
        ...BUTTONS.map((b) => ({ type: 'transaction', label: b.label, href: href(b.mint) })),
        {
          type: 'transaction',
          label: 'Pay',
          href: href('{token}'),
          parameters: [{ name: 'token', label: 'Another token: paste its mint address', required: true }],
        },
      ],
    },
  });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = (await req.json().catch(() => null)) as { account?: unknown } | null;
  const payer = toPublicKey(body?.account);
  if (!payer) return actionError('Missing or invalid wallet address.');
  const mint = new URL(req.url).searchParams.get('token');

  try {
    const invoice = await getInvoice(params.id);
    if (!invoice) return actionError('Invoice not found.', 404);
    if (invoice.status !== 'pending') {
      const why = invoice.status === 'paid' ? 'This invoice is already paid.' : 'This invoice was cancelled.';
      return actionError(why, 409);
    }
    if (payer.toBase58() === invoice.recipient) {
      return actionError('This is the wallet receiving the payment. Pay from a different wallet.');
    }

    const result = await createQuote(invoice, mint);
    if (result.blocked || !result.quote) return actionError(result.blocked ?? 'This token cannot be used.', 422);
    // A Blink has no room to show warnings, so risky tokens go through the full payment page.
    if (result.safety.level === 'red' || result.liquidity.level === 'red') {
      return actionError(
        `${result.token.symbol} needs a closer look before paying. Open ${APP_URL}/pay/${invoice.id} to see the checks.`,
        422,
      );
    }

    const quote = await getQuote(result.quote.id);
    if (!quote) return actionError('Could not lock a price. Try again.', 500);
    const { transaction } = await buildPaymentTransaction(quote, invoice, payer);
    const amount = formatTokenDisplay(quote.amount_raw, quote.decimals, quote.symbol);

    return actionJson({
      type: 'transaction',
      transaction,
      message: `Paying ${money(invoice)} with ${amount} ${quote.symbol}. This amount is held for 5 minutes.`,
      links: {
        next: {
          type: 'inline',
          action: {
            type: 'completed',
            icon: ICON,
            title: `Paid ${invoice.freelancer_name}`,
            description: `Payment sent. The receipt is at ${APP_URL}/pay/${invoice.id} once Solana confirms it.`,
            label: 'Paid',
          },
        },
      },
    });
  } catch (e) {
    if (e instanceof QuoteError || e instanceof PaymentBuildError) return actionError(e.message, e.status);
    console.error(e);
    return actionError('Could not build the payment. Try again.', 500);
  }
}

export const OPTIONS = actionOptions;
