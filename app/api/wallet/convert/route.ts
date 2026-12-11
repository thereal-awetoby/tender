import { NextResponse, type NextRequest } from 'next/server';
import { buildConvertTransaction } from '@/lib/convert';
import { SendError } from '@/lib/send';
import { getSessionWallet } from '@/lib/session';
import { toPublicKey } from '@/lib/solana';

export const dynamic = 'force-dynamic';

/** POST { mint, amount, symbol }: an unsigned Jupiter swap of that token to USDC, in the same wallet. */
export async function POST(req: NextRequest) {
  const wallet = getSessionWallet();
  const owner = wallet ? toPublicKey(wallet) : null;
  if (!owner) return NextResponse.json({ error: 'Sign in again to convert.' }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { mint?: unknown; amount?: unknown; symbol?: unknown } | null;
  const mint = toPublicKey(body?.mint);
  const amount = typeof body?.amount === 'string' ? body.amount.trim() : '';
  const symbol =
    typeof body?.symbol === 'string' && /^[\w.$-]{1,16}$/.test(body.symbol) ? body.symbol : 'this token';
  if (!mint) return NextResponse.json({ error: 'Pick a token to convert.' }, { status: 400 });
  if (!amount || amount.length > 40) return NextResponse.json({ error: 'Enter an amount.' }, { status: 400 });

  try {
    const plan = await buildConvertTransaction(owner, mint.toBase58(), amount, symbol);
    return NextResponse.json(plan, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof SendError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error('convert build failed', e);
    return NextResponse.json({ error: 'Could not prepare the conversion. Try again in a moment.' }, { status: 502 });
  }
}
