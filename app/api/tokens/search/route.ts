import { NextResponse, type NextRequest } from 'next/server';
import { CoinGeckoError, searchTokens } from '@/lib/coingecko';

export const dynamic = 'force-dynamic';

/** Solana tokens by name, ticker or mint address, for paying with a token that isn't listed. */
export async function GET(req: NextRequest) {
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim();
  if (q.length < 2 || q.length > 64) return NextResponse.json({ tokens: [] });
  try {
    return NextResponse.json({ tokens: await searchTokens(q) });
  } catch (e) {
    if (!(e instanceof CoinGeckoError)) console.error(e);
    return NextResponse.json({ error: 'Token search is unavailable right now.' }, { status: 503 });
  }
}
