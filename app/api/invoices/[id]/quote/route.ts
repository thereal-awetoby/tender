import { NextResponse, type NextRequest } from 'next/server';
import { getInvoice } from '@/lib/db';
import { createQuote, QuoteError } from '@/lib/quote';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Client picked a token: price it, check it, and lock the amount for 5 minutes. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const body = (await req.json().catch(() => null)) as { mint?: unknown } | null;
  try {
    const invoice = await getInvoice(params.id);
    if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    if (invoice.status === 'paid') return NextResponse.json({ error: 'This invoice is already paid.' }, { status: 409 });
    if (invoice.status !== 'pending') {
      return NextResponse.json({ error: 'This invoice is no longer open.' }, { status: 409 });
    }
    return NextResponse.json(await createQuote(invoice, body?.mint));
  } catch (e) {
    if (e instanceof QuoteError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'Something went wrong getting a price. Try again.' }, { status: 500 });
  }
}
