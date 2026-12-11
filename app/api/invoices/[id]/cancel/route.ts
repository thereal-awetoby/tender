import { NextResponse, type NextRequest } from 'next/server';
import { confirmInvoice } from '@/lib/confirm';
import { cancelInvoice, getInvoice } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

/** The freelancer cancels an unpaid invoice. Its link stops accepting payments. */
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  try {
    const invoice = await getInvoice(params.id);
    if (!invoice || invoice.recipient !== wallet) {
      return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    }
    if (invoice.status === 'cancelled') return NextResponse.json({ status: 'cancelled' });
    // A payment may have landed since the dashboard loaded.
    if (invoice.status === 'paid' || (await confirmInvoice(invoice))) {
      return NextResponse.json({ error: 'This invoice is already paid.' }, { status: 409 });
    }
    if (!(await cancelInvoice(invoice.id, wallet))) {
      return NextResponse.json({ error: 'This invoice just changed. Refresh and try again.' }, { status: 409 });
    }
    return NextResponse.json({ status: 'cancelled' });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not cancel the invoice. Try again.' }, { status: 500 });
  }
}
