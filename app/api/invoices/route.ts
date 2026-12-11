import { NextResponse, type NextRequest } from 'next/server';
import { createInvoice, InvoiceInputError } from '@/lib/invoices';

export const dynamic = 'force-dynamic';

/** Creates an invoice and permanently locks its value in US dollars. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  try {
    const id = await createInvoice({
      recipient: body.recipient,
      freelancerName: body.freelancerName,
      clientName: body.clientName,
      description: body.description,
      currency: body.currency,
      amount: body.amount,
      autoConvert: body.autoConvert,
      dueInDays: body.dueInDays,
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (e) {
    if (e instanceof InvoiceInputError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'Could not save the invoice. Try again.' }, { status: 500 });
  }
}
