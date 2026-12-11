import { NextResponse, type NextRequest } from 'next/server';
import { APP_URL } from '@/lib/config';
import { getInvoice } from '@/lib/db';
import { buildInvoicePdf } from '@/lib/receipt-pdf';

export const dynamic = 'force-dynamic';

/** The invoice as a PDF. Anyone with the invoice link can download it, like the page itself. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const invoice = await getInvoice(params.id);
    if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    const pdf = buildInvoicePdf({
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
      dueDate: invoice.due_date,
      status: invoice.status,
      paidAt: invoice.paid_at,
      autoConvert: invoice.auto_convert,
      payUrl: `${APP_URL}/pay/${invoice.id}`,
      generatedAt: new Date().toISOString(),
    });
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="tender-invoice-${invoice.id}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not make the invoice PDF.' }, { status: 500 });
  }
}
