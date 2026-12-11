import { NextResponse, type NextRequest } from 'next/server';
import { getInvoice } from '@/lib/db';
import { getHoldings } from '@/lib/holdings';
import { toPublicKey } from '@/lib/solana';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

/** The connected wallet's tokens, priced, and which of them can pay this invoice. */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const owner = toPublicKey(new URL(req.url).searchParams.get('owner'));
  if (!owner) return NextResponse.json({ error: 'That is not a valid wallet address.' }, { status: 400 });
  try {
    const invoice = await getInvoice(params.id);
    if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    if (invoice.status !== 'pending') {
      return NextResponse.json({ error: 'This invoice is no longer open.' }, { status: 409 });
    }
    return NextResponse.json(await getHoldings(invoice, owner));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not read this wallet right now.' }, { status: 503 });
  }
}
