import { NextResponse, type NextRequest } from 'next/server';
import { APP_URL } from '@/lib/config';
import { getInvoice, getQuote } from '@/lib/db';
import { buildPaymentTransaction, PaymentBuildError } from '@/lib/solana-pay';
import { toPublicKey } from '@/lib/solana';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Solana Pay transaction request: wallets GET a label, then POST the payer's address.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept-Encoding',
};

function fail(message: string, status: number) {
  return NextResponse.json({ message, error: message }, { status, headers: CORS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function GET() {
  return NextResponse.json({ label: 'Tender', icon: `${APP_URL}/icon.svg` }, { headers: CORS });
}

export async function POST(req: NextRequest, { params }: { params: { quoteId: string } }) {
  const body = (await req.json().catch(() => null)) as { account?: unknown } | null;
  const payer = toPublicKey(body?.account);
  if (!payer) return fail('Missing or invalid wallet address.', 400);

  try {
    const quote = await getQuote(params.quoteId);
    if (!quote) return fail('Payment not found.', 404);
    const invoice = await getInvoice(quote.invoice_id);
    if (!invoice) return fail('Invoice not found.', 404);

    if (invoice.status !== 'pending') {
      return fail(invoice.status === 'paid' ? 'This invoice is already paid.' : 'This invoice was cancelled.', 409);
    }
    if (quote.status !== 'open') return fail('This price lock was already used.', 409);
    if (Date.parse(quote.expires_at) <= Date.now()) {
      return fail('The 5-minute price lock expired. Get a new price on the payment page.', 410);
    }
    if (payer.toBase58() === invoice.recipient) {
      return fail('This is the wallet receiving the payment. Pay from a different wallet.', 400);
    }

    const result = await buildPaymentTransaction(quote, invoice, payer);
    return NextResponse.json(result, { headers: CORS });
  } catch (e) {
    if (e instanceof PaymentBuildError) return fail(e.message, e.status);
    console.error(e);
    return fail('Could not build the payment. Try again.', 500);
  }
}
