import { NextResponse, type NextRequest } from 'next/server';
import { getInvoice, markViewed } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

/**
 * The payment page reports that it was opened, so the freelancer can see the client got the link.
 * It is sent from the browser, not on page load, so link previews in chat apps don't count.
 */
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const invoice = await getInvoice(params.id);
    if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    if (invoice.status === 'pending' && !invoice.viewed_at && getSessionWallet() !== invoice.recipient) {
      await markViewed(invoice.id);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not record the visit.' }, { status: 500 });
  }
}
