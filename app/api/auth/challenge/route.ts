import { NextResponse, type NextRequest } from 'next/server';
import { createChallenge } from '@/lib/session';
import { toPublicKey } from '@/lib/solana';

export const dynamic = 'force-dynamic';

/** Step 1 of signing in: a message for the wallet to sign. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { wallet?: unknown } | null;
  const wallet = toPublicKey(body?.wallet);
  if (!wallet) return NextResponse.json({ error: 'Connect a wallet first.' }, { status: 400 });
  return NextResponse.json(createChallenge(wallet.toBase58()));
}
