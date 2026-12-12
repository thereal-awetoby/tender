import { NextResponse } from 'next/server';
import { getCuratedTokens } from '@/lib/coingecko';

export const dynamic = 'force-dynamic';

/** The listed tokens with CoinGecko prices, for the Android app's token picker. */
export async function GET() {
  try {
    return NextResponse.json({ tokens: await getCuratedTokens() });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Token prices are unavailable right now.' }, { status: 503 });
  }
}
