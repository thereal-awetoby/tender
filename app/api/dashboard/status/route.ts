import { NextResponse, type NextRequest } from 'next/server';
import { getUpdates } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** Polled by the open dashboard: which of the listed invoices were paid or opened. Reads the database only. */
export async function POST(req: NextRequest) {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === 'string') : [];
  try {
    return NextResponse.json(await getUpdates(wallet, ids));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not check invoices.' }, { status: 500 });
  }
}
