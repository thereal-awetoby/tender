import { NextResponse, type NextRequest } from 'next/server';
import { getInvoice, getPaidDetails, toPublicInvoice } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** One invoice as the payment page shows it, for the Android app. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const row = await getInvoice(params.id);
    if (!row) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    return NextResponse.json({
      invoice: toPublicInvoice(row),
      createdAt: row.created_at,
      paid: await getPaidDetails(row),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not load the invoice.' }, { status: 500 });
  }
}
