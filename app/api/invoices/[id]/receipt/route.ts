import { NextResponse, type NextRequest } from 'next/server';
import { APP_URL } from '@/lib/config';
import { confirmInvoice } from '@/lib/confirm';
import { getInvoice, getPaidDetails, getQuote } from '@/lib/db';
import { formatUnits } from '@/lib/rate-lock';
import { buildReceiptPdf } from '@/lib/receipt-pdf';

export const dynamic = 'force-dynamic';

/** PDF receipt for a paid invoice. Anyone with the invoice link can download it, like the page itself. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    let invoice = await getInvoice(params.id);
    if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    if (invoice.status === 'pending' && (await confirmInvoice(invoice))) {
      invoice = (await getInvoice(invoice.id)) ?? invoice;
    }
    const paid = await getPaidDetails(invoice);
    const quote = invoice.paid_quote_id ? await getQuote(invoice.paid_quote_id) : null;
    if (!paid || !quote) {
      return NextResponse.json({ error: 'There is no receipt until the invoice is paid.' }, { status: 409 });
    }
    const pdf = buildReceiptPdf({
      invoiceId: invoice.id,
      freelancerName: invoice.freelancer_name,
      recipient: invoice.recipient,
      clientName: invoice.client_name,
      description: invoice.description,
      currency: invoice.fiat_currency,
      fiatAmount: String(invoice.fiat_amount),
      fxRate: String(invoice.fx_rate),
      usdMicros: String(invoice.usd_micros),
      lockedAt: invoice.locked_at,
      paidAt: paid.at,
      paidAmount: formatUnits(BigInt(quote.amount_raw), quote.decimals),
      paidSymbol: quote.symbol,
      receivedAmount: paid.converted ? formatUnits(BigInt(quote.receive_raw), quote.receive_decimals) : null,
      receivedSymbol: paid.converted ? paid.receivedSymbol : null,
      signature: paid.signature,
      payUrl: `${APP_URL}/pay/${invoice.id}`,
      generatedAt: new Date().toISOString(),
    });
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="tender-receipt-${invoice.id}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not make the receipt.' }, { status: 500 });
  }
}
