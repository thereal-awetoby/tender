import { NextResponse, type NextRequest } from 'next/server';
import { clientKey } from '@/lib/accounting';
import { APP_URL } from '@/lib/config';
import { getProfileByWallet, listInvoices, toHistoryItem } from '@/lib/db';
import { buildStatementPdf } from '@/lib/receipt-pdf';
import { getSessionWallet } from '@/lib/session';
import { clientLines, faceTotals, incomeLines, slug } from '@/lib/statement';

export const dynamic = 'force-dynamic';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayText = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;

/**
 * GET ?year=2026: an income statement, every payment received that year.
 * GET ?client=Acme: a statement for one client, every invoice sent to them, paid and owed.
 */
export async function GET(req: NextRequest) {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const params = new URL(req.url).searchParams;
  const now = new Date();
  try {
    const [profile, invoices] = await Promise.all([getProfileByWallet(wallet), listInvoices(wallet, 5000)]);
    const items = invoices.map(toHistoryItem);
    const freelancerName = profile?.display_name ?? invoices[0]?.freelancer_name ?? 'Freelancer';
    const client = params.get('client');

    let pdf: Uint8Array;
    let file: string;
    if (client != null) {
      const key = clientKey(client.slice(0, 80));
      const lines = clientLines(items, key, now);
      if (lines.length === 0) return NextResponse.json({ error: 'No invoices for this client.' }, { status: 404 });
      const name = lines[lines.length - 1].client?.trim().replace(/\s+/g, ' ') ?? client;
      pdf = buildStatementPdf({
        kind: 'client',
        freelancerName,
        recipient: wallet,
        clientName: name,
        period: `${dayText(new Date(lines[0].date))} to ${dayText(now)}`,
        rows: lines,
        faceTotals: faceTotals(lines),
        generatedAt: now.toISOString(),
        appUrl: APP_URL,
      });
      file = `tender-statement-${slug(name)}.pdf`;
    } else {
      const asked = Number(params.get('year'));
      const year = Number.isInteger(asked) && asked >= 2020 && asked <= now.getUTCFullYear() ? asked : now.getUTCFullYear();
      const lines = incomeLines(items, year, now);
      const end = year === now.getUTCFullYear() ? dayText(now) : `31 Dec ${year}`;
      pdf = buildStatementPdf({
        kind: 'income',
        freelancerName,
        recipient: wallet,
        clientName: null,
        period: `1 Jan ${year} to ${end}`,
        rows: lines,
        faceTotals: faceTotals(lines),
        generatedAt: now.toISOString(),
        appUrl: APP_URL,
      });
      file = `tender-income-${year}.pdf`;
    }

    return new NextResponse(Buffer.from(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${file}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (e) {
    console.error('statement failed', e);
    return NextResponse.json({ error: 'Could not build the statement. Try again.' }, { status: 500 });
  }
}
