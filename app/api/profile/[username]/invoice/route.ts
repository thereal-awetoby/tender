import { NextResponse, type NextRequest } from 'next/server';
import { getProfileByUsername, getTemplate } from '@/lib/db';
import { createInvoice, InvoiceInputError } from '@/lib/invoices';

export const dynamic = 'force-dynamic';

/** A client starts a payment from a freelancer's public page: from a saved service or a custom amount. */
export async function POST(req: NextRequest, { params }: { params: { username: string } }) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const profile = await getProfileByUsername(params.username);
    if (!profile) return NextResponse.json({ error: 'This page no longer exists.' }, { status: 404 });

    if (typeof body?.templateId === 'string') {
      const template = await getTemplate(body.templateId);
      if (!template || template.owner !== profile.wallet) {
        return NextResponse.json({ error: 'That service is no longer offered.' }, { status: 404 });
      }
      const id = await createInvoice({
        recipient: profile.wallet,
        freelancerName: profile.display_name,
        clientName: body.clientName,
        description: template.description,
        currency: template.fiat_currency,
        amount: String(template.fiat_amount),
        autoConvert: template.auto_convert,
      });
      return NextResponse.json({ id }, { status: 201 });
    }

    const id = await createInvoice({
      recipient: profile.wallet,
      freelancerName: profile.display_name,
      clientName: body?.clientName,
      description: body?.description,
      currency: body?.currency,
      amount: body?.amount,
      autoConvert: profile.auto_convert,
    });
    return NextResponse.json({ id }, { status: 201 });
  } catch (e) {
    if (e instanceof InvoiceInputError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'Could not start the payment. Try again.' }, { status: 500 });
  }
}
