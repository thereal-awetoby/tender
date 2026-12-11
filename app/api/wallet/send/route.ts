import { NextResponse, type NextRequest } from 'next/server';
import { buildSendTransaction, SendError } from '@/lib/send';
import { getSessionWallet } from '@/lib/session';
import { toPublicKey } from '@/lib/solana';

export const dynamic = 'force-dynamic';

/**
 * POST { mint, amount, to, symbol }: an unsigned transfer from the signed-in wallet, for its
 * wallet app to sign. Nothing is signed or sent here.
 */
export async function POST(req: NextRequest) {
  const wallet = getSessionWallet();
  const owner = wallet ? toPublicKey(wallet) : null;
  if (!owner) return NextResponse.json({ error: 'Sign in again to send.' }, { status: 401 });

  const body = (await req.json().catch(() => null)) as
    | { mint?: unknown; amount?: unknown; to?: unknown; symbol?: unknown }
    | null;
  const to = toPublicKey(typeof body?.to === 'string' ? body.to.trim() : null);
  const mint = toPublicKey(body?.mint);
  const amount = typeof body?.amount === 'string' ? body.amount.trim() : '';
  const symbol =
    typeof body?.symbol === 'string' && /^[\w.$-]{1,16}$/.test(body.symbol) ? body.symbol : 'this token';

  if (!to) return NextResponse.json({ error: 'That is not a Solana address. Check it and paste it again.' }, { status: 400 });
  if (!mint) return NextResponse.json({ error: 'Pick a token to send.' }, { status: 400 });
  if (!amount || amount.length > 40) return NextResponse.json({ error: 'Enter an amount.' }, { status: 400 });

  try {
    const plan = await buildSendTransaction(owner, to, mint.toBase58(), amount, symbol);
    return NextResponse.json(plan, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof SendError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('send build failed', e);
    return NextResponse.json({ error: 'Could not prepare the transfer. Try again in a moment.' }, { status: 502 });
  }
}
