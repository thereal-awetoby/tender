import { NextResponse, type NextRequest } from 'next/server';
import { confirmInvoice } from '@/lib/confirm';
import { getInvoice, getPaidDetails } from '@/lib/db';
import type { StatusResult } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** Polled by the payment page. Confirms payments on-chain by each quote's reference key. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    let invoice = await getInvoice(params.id);
    if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });

    if (invoice.status === 'pending' && (await confirmInvoice(invoice))) {
      invoice = (await getInvoice(invoice.id)) ?? invoice;
    }
    const result: StatusResult = { status: invoice.status, paid: await getPaidDetails(invoice) };
    return NextResponse.json(result);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not check the payment status.' }, { status: 500 });
  }
}
