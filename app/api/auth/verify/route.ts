import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, sessionCookieOptions, sessionToken, verifyChallenge } from '@/lib/session';

export const dynamic = 'force-dynamic';

/**
 * Step 2: check the signature and start a 30-day session. The Android app asks for the session
 * token in the response (client: 'app') and sends it back as a bearer token.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    token?: unknown;
    signature?: unknown;
    client?: unknown;
  } | null;
  const wallet = verifyChallenge(body?.token, body?.signature);
  if (!wallet) {
    return NextResponse.json({ error: 'The signature did not match. Try signing in again.' }, { status: 401 });
  }
  const session = sessionToken(wallet);
  const res = NextResponse.json(body?.client === 'app' ? { wallet, token: session } : { wallet });
  res.cookies.set(SESSION_COOKIE, session, sessionCookieOptions);
  return res;
}
