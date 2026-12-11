import { ImageResponse } from 'next/og';
import { getProfileByUsername, listTemplates } from '@/lib/db';
import { formatFiat } from '@/lib/format';
import { clip, OG_SIZE, OgCard, ogOptions } from '@/lib/og';

export const runtime = 'nodejs';
export const alt = 'A Tender Pay Me page';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** The preview for a Pay Me link: whose page it is and what they offer. */
export default async function Image({ params }: { params: { username: string } }) {
  const profile = await getProfileByUsername(params.username).catch(() => null);
  const templates = profile ? await listTemplates(profile.wallet).catch(() => []) : [];

  const big = clip(profile?.display_name ?? 'Pay Me', 24);
  const first = templates[0];
  const sub = !profile
    ? null
    : first
      ? clip(
          templates.length === 1
            ? `${first.description}, ${formatFiat(String(first.fiat_amount), first.fiat_currency)}`
            : `${templates.length} services, or any amount`,
          52,
        )
      : 'Enter an amount and pay';
  const footLeft = 'Pay with SOL, USDC or any Solana token';
  const options = await ogOptions(['Pay Me page', big, sub ?? '', footLeft].join(''));

  return new ImageResponse(
    <OgCard eyebrow="Pay Me page" big={big} bigSize={big.length > 16 ? 92 : 112} sub={sub} footLeft={footLeft} />,
    options,
  );
}
