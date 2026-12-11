import 'server-only';

/** Link previews: 1200 x 630, the size WhatsApp, X, Slack and iMessage all show in full. */
export const OG_SIZE = { width: 1200, height: 630 };

const BG = '#0b0b0a';
const TEXT = '#f1f0ed';
const MUTED = '#9b9993';
const LINE = '#2b2a27';
const ACCENT = '#fdbc44';

const fontCache = new Map<string, ArrayBuffer>();

/**
 * Inter Tight from Google Fonts, cut down to the characters on the card (the approach Vercel
 * documents for next/og). Noto Sans comes second for any symbol Inter Tight lacks.
 * Returns no fonts if Google can't be reached; the card then uses next/og's built-in font.
 */
async function load(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  const key = `${family}:${weight}:${text}`;
  const hit = fontCache.get(key);
  if (hit) return hit;
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`)
    ).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.arrayBuffer();
    if (fontCache.size > 200) fontCache.clear();
    fontCache.set(key, data);
    return data;
  } catch {
    return null;
  }
}

/**
 * Options for ImageResponse: the card size and the fonts that loaded. With none, the fonts key
 * is left out so next/og falls back to its own font instead of failing.
 */
export async function ogOptions(text: string) {
  const fonts = await ogFonts(text);
  return fonts.length > 0 ? { ...OG_SIZE, fonts } : { ...OG_SIZE };
}

async function ogFonts(text: string) {
  const chars = Array.from(new Set(`tender${text}0123456789`)).join('');
  const [regular, semibold, fallback] = await Promise.all([
    load('Inter+Tight', 400, chars),
    load('Inter+Tight', 600, chars),
    load('Noto+Sans', 600, chars),
  ]);
  const fonts: { name: string; data: ArrayBuffer; weight: 400 | 600; style: 'normal' }[] = [];
  if (regular) fonts.push({ name: 'Inter Tight', data: regular, weight: 400, style: 'normal' });
  if (semibold) fonts.push({ name: 'Inter Tight', data: semibold, weight: 600, style: 'normal' });
  if (fallback) fonts.push({ name: 'Noto Sans', data: fallback, weight: 600, style: 'normal' });
  return fonts;
}

/** Shortens text to `max` characters, ending in an ellipsis. */
export function clip(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, ' ');
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <g fill="none" strokeWidth="3.4" transform="translate(16 16) scale(0.78) translate(-15.75 -16.1)">
        <path d="M13 3.5v17a6.5 6.5 0 0 0 6.5 6.5H24" stroke={TEXT} />
        <path d="M7.5 10.75h16M7.5 17.25h16" stroke={ACCENT} />
      </g>
    </svg>
  );
}

/** How a status dot looks: solid when done, hollow while waiting, marigold when it needs a look. */
export type OgDot = 'solid' | 'hollow' | 'accent' | null;

/**
 * The shared card: logo at the top, one big figure in the middle, a footer line with an
 * optional status. Every box with more than one child is a flex box, as next/og requires.
 */
export function OgCard({
  eyebrow,
  big,
  bigSize = 112,
  sub,
  footLeft,
  footRight,
  dot = null,
}: {
  eyebrow: string;
  big: string;
  bigSize?: number;
  sub?: string | null;
  footLeft: string;
  footRight?: string | null;
  dot?: OgDot;
}) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '64px 76px 58px',
        background: BG,
        color: TEXT,
        fontFamily: 'Inter Tight, Noto Sans',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Mark size={52} />
        <div style={{ display: 'flex', fontSize: 36, fontWeight: 600, letterSpacing: -0.5 }}>tender</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', fontSize: 32, color: MUTED }}>{eyebrow}</div>
        <div style={{ display: 'flex', marginTop: 6, fontSize: bigSize, fontWeight: 600, letterSpacing: -3, lineHeight: 1.05 }}>
          {big}
        </div>
        {sub ? <div style={{ display: 'flex', marginTop: 14, fontSize: 34, color: MUTED }}>{sub}</div> : null}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 26,
          borderTop: `2px solid ${LINE}`,
          fontSize: 27,
          color: MUTED,
        }}
      >
        <div style={{ display: 'flex' }}>{footLeft}</div>
        {footRight ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: TEXT, fontWeight: 600 }}>
            {dot ? (
              <div
                style={{
                  display: 'flex',
                  width: 14,
                  height: 14,
                  borderRadius: 999,
                  border: `3px solid ${dot === 'accent' ? ACCENT : TEXT}`,
                  background: dot === 'hollow' ? 'transparent' : dot === 'accent' ? ACCENT : TEXT,
                }}
              />
            ) : null}
            <div style={{ display: 'flex' }}>{footRight}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
