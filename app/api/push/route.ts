import { NextResponse, type NextRequest } from 'next/server';
import { deletePushTokens, savePushToken } from '@/lib/db';
import { PUSH_TOKEN } from '@/lib/push';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

async function readToken(req: NextRequest): Promise<string | null> {
  const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
  return typeof body?.token === 'string' && PUSH_TOKEN.test(body.token) ? body.token : null;
}

/** The Android app registers its push token, so a payment reaches the freelancer's phone. */
export async function POST(req: NextRequest) {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const token = await readToken(req);
  if (!token) return NextResponse.json({ error: 'That is not a push token.' }, { status: 400 });
  try {
    await savePushToken(token, wallet);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not turn on payment alerts.' }, { status: 500 });
  }
}

/** Signing out of the app stops alerts for that phone. */
export async function DELETE(req: NextRequest) {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const token = await readToken(req);
  if (!token) return NextResponse.json({ error: 'That is not a push token.' }, { status: 400 });
  try {
    await deletePushTokens([token], wallet);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not turn off payment alerts.' }, { status: 500 });
  }
}
