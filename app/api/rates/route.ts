import { NextResponse } from 'next/server';
import { getCuratedTokens, getFiatRates } from '@/lib/coingecko';
import type { TokenOption } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** Naira, euro and pound per dollar, and the listed tokens' prices, for the Android app's converter. */
export async function GET() {
  const [rates, tokens] = await Promise.all([
    getFiatRates().catch(() => null),
    getCuratedTokens().catch((): TokenOption[] => []),
  ]);
  if (!rates) return NextResponse.json({ error: 'Exchange rates are unavailable right now.' }, { status: 503 });
  return NextResponse.json({ rates, tokens });
}
