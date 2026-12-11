import { NextResponse } from 'next/server';
import { confirmMany } from '@/lib/confirm';
import { listInvoices } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Confirms payments that landed while nobody had the payment page open. */
export async function POST() {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  try {
    const updated = await confirmMany(await listInvoices(wallet, 200));
    return NextResponse.json({ updated });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not check payments.' }, { status: 500 });
  }
}
