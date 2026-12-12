import { NextResponse, type NextRequest } from 'next/server';
import { listInvoices, toHistoryItem } from '@/lib/db';
import { createInvoice, InvoiceInputError } from '@/lib/invoices';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** The signed-in freelancer's invoices, newest first. Used by the Android app. */
export async function GET() {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  try {
    const rows = await listInvoices(wallet, 200);
    return NextResponse.json({ invoices: rows.map(toHistoryItem) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not load your invoices.' }, { status: 500 });
  }
}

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
