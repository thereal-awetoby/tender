import 'server-only';
import { dueDateIn } from './accounting';
import { FIAT_CURRENCIES, MIN_USD_MICROS, type FiatCurrency } from './config';
import { getFiatRates } from './coingecko';
import { insertInvoice, newInvoiceId } from './db';
import { usdMicrosFromFiat } from './rate-lock';
import { toPublicKey } from './solana';

export class InvoiceInputError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

export function parseCurrency(value: unknown): FiatCurrency {
  if (!(FIAT_CURRENCIES as readonly string[]).includes(value as string)) {
    throw new InvoiceInputError(400, 'Choose USD, NGN, EUR or GBP.');
  }
  return value as FiatCurrency;
}

export function parseAmount(value: unknown): string {
  const amount = String(value ?? '').trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
    throw new InvoiceInputError(400, 'Enter an amount like 250 or 250.50.');
  }
  return amount;
}

/** Days until payment is due, from the create form. Empty or 0 means on receipt. */
export function parseDueInDays(value: unknown): number | null {
  if (value == null || value === '' || value === 0 || value === '0') return null;
  const days =
    typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    throw new InvoiceInputError(400, 'Pick when the invoice is due: on receipt, or within a year.');
  }
  return days;
}

export interface NewInvoice {
  recipient: unknown;
  freelancerName: unknown;
  clientName: unknown;
  description: unknown;
  currency: unknown;
  amount: unknown;
  autoConvert: unknown;
  dueInDays?: unknown;
}

/** Validates the input, locks the value in US dollars at today's CoinGecko rate, and saves it. */
export async function createInvoice(input: NewInvoice): Promise<string> {
  const recipient = toPublicKey(input.recipient);
  if (!recipient) throw new InvoiceInputError(400, 'Connect the wallet that should receive the payment.');

  const freelancerName = cleanText(input.freelancerName, 80);
  if (!freelancerName) throw new InvoiceInputError(400, 'Add your name or business name.');
  const clientName = cleanText(input.clientName, 80) || null;
  const description = cleanText(input.description, 280);
  if (!description) throw new InvoiceInputError(400, 'Say what the invoice is for.');
  const currency = parseCurrency(input.currency);
  const amount = parseAmount(input.amount);
  const dueInDays = parseDueInDays(input.dueInDays);

  let fxRate = '1';
  if (currency !== 'USD') {
    try {
      fxRate = (await getFiatRates()).perUsd[currency];
    } catch {
      throw new InvoiceInputError(
        503,
        `Live ${currency} rates from CoinGecko are unavailable, so the invoice can't be locked right now. Try again shortly, or invoice in USD.`,
      );
    }
  }

  const usdMicros = usdMicrosFromFiat(amount, fxRate);
  if (usdMicros < MIN_USD_MICROS) throw new InvoiceInputError(400, 'The smallest invoice is $0.10.');

  const row = await insertInvoice({
    id: newInvoiceId(),
    recipient: recipient.toBase58(),
    freelancer_name: freelancerName,
    client_name: clientName,
    description,
    fiat_currency: currency,
    fiat_amount: amount,
    fx_rate: fxRate,
    usd_micros: usdMicros.toString(),
    locked_at: new Date().toISOString(),
    auto_convert: input.autoConvert === true,
    due_date: dueInDays ? dueDateIn(dueInDays) : null,
  });
  return row.id;
}
