import { NextResponse } from 'next/server';
import { APP_URL, CURATED_TOKENS, USDC_MINT } from '@/lib/config';
import { getQuotesByIds, listInvoices } from '@/lib/db';
import { formatUnits } from '@/lib/rate-lock';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

function cell(value: string | null | undefined): string {
  let v = value ?? '';
  // Spreadsheets run cells that start with these as formulas.
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Every invoice for the signed-in wallet as CSV, for a spreadsheet or an accountant. */
export async function GET() {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  try {
    const invoices = await listInvoices(wallet, 5000);
    const quotes = await getQuotesByIds(invoices.map((i) => i.paid_quote_id).filter((x): x is string => !!x));
    const header = [
      'Invoice',
      'Created (UTC)',
      'Status',
      'Client',
      'Description',
      'Currency',
      'Amount',
      'USD value',
      'Locked at (UTC)',
      'Due date',
      'Opened by client (UTC)',
      'Settles in',
      'Paid at (UTC)',
      'Paid with',
      'Amount paid',
      'Received',
      'Amount received',
      'Transaction',
      'Link',
    ];
    const lines = [header.join(',')];
    for (const inv of invoices) {
      const q = inv.paid_quote_id ? quotes.get(inv.paid_quote_id) : undefined;
      const receivedSymbol = q
        ? q.receive_mint === USDC_MINT
          ? 'USDC'
          : q.receive_mint === q.mint
            ? q.symbol
            : (CURATED_TOKENS.find((t) => t.mint === q.receive_mint)?.symbol ?? q.receive_mint)
        : '';
      lines.push(
        [
          inv.id,
          inv.created_at,
          inv.status,
          inv.client_name,
          inv.description,
          inv.fiat_currency,
          String(inv.fiat_amount),
          formatUnits(BigInt(String(inv.usd_micros)), 6),
          inv.locked_at,
          inv.due_date,
          inv.viewed_at,
          inv.auto_convert ? 'USDC' : 'Token paid',
          inv.paid_at,
          q?.symbol,
          q ? formatUnits(BigInt(q.amount_raw), q.decimals) : '',
          receivedSymbol,
          q ? formatUnits(BigInt(q.receive_raw), q.receive_decimals) : '',
          inv.paid_signature,
          `${APP_URL}/pay/${inv.id}`,
        ]
          .map((v) => cell(v))
          .join(','),
      );
    }
    const day = new Date().toISOString().slice(0, 10);
    return new NextResponse(`﻿${lines.join('\r\n')}\r\n`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="tender-invoices-${day}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not export invoices.' }, { status: 500 });
  }
}
