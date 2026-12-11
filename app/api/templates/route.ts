import { NextResponse, type NextRequest } from 'next/server';
import { insertTemplate, listTemplates, toPublicTemplate } from '@/lib/db';
import { cleanText, InvoiceInputError, parseAmount, parseCurrency } from '@/lib/invoices';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

const MAX_TEMPLATES = 50;

/** Saves a reusable invoice for the signed-in wallet. */
export async function POST(req: NextRequest) {
  const owner = getSessionWallet();
  if (!owner) return NextResponse.json({ error: 'Sign in to save templates.' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const description = cleanText(body?.description, 280);
    if (!description) throw new InvoiceInputError(400, 'Say what the invoice is for.');
    const currency = parseCurrency(body?.currency);
    const amount = parseAmount(body?.amount);
    const existing = await listTemplates(owner);
    if (existing.length >= MAX_TEMPLATES) {
      return NextResponse.json({ error: 'You have 50 templates. Delete one to save another.' }, { status: 409 });
    }
    const duplicate = existing.find(
      (t) => t.description === description && t.fiat_currency === currency && Number(t.fiat_amount) === Number(amount),
    );
    if (duplicate) return NextResponse.json(toPublicTemplate(duplicate));
    const row = await insertTemplate({
      owner,
      description,
      fiat_currency: currency,
      fiat_amount: amount,
      auto_convert: body?.autoConvert === true,
    });
    return NextResponse.json(toPublicTemplate(row), { status: 201 });
  } catch (e) {
    if (e instanceof InvoiceInputError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'Could not save the template.' }, { status: 500 });
  }
}
