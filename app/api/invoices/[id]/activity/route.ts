import { NextResponse, type NextRequest } from 'next/server';
import { activityFor } from '@/lib/activity';
import { getInvoice, listQuotesFor } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** What happened to one invoice, for the wallet it pays. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  try {
    const invoice = await getInvoice(params.id);
    if (!invoice || invoice.recipient !== wallet) {
      return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    }
    const quotes = await listQuotesFor(invoice.id);
    return NextResponse.json({ events: activityFor(invoice, quotes) }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    console.error('activity failed', e);
    return NextResponse.json({ error: 'Could not load the activity. Try again.' }, { status: 500 });
  }
}
