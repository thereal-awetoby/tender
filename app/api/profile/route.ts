import { NextResponse, type NextRequest } from 'next/server';
import { toPublicProfile, upsertProfile, USERNAME, UsernameTakenError } from '@/lib/db';
import { cleanText, InvoiceInputError, parseCurrency } from '@/lib/invoices';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** Paths the profile page can't take. */
const RESERVED = new Set(['admin', 'api', 'create', 'dashboard', 'pay', 'profile', 'settings', 'tender', 'help']);

/** Creates or updates the signed-in wallet's public Pay Me page. */
export async function POST(req: NextRequest) {
  const wallet = getSessionWallet();
  if (!wallet) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const username = cleanText(body?.username, 30).toLowerCase();
    if (!USERNAME.test(username)) {
      throw new InvoiceInputError(400, 'Use 3 to 30 lowercase letters, numbers or dashes for your username.');
    }
    if (RESERVED.has(username)) throw new InvoiceInputError(400, 'That username is reserved. Try another.');
    const displayName = cleanText(body?.displayName, 80);
    if (!displayName) throw new InvoiceInputError(400, 'Add the name clients should see.');
    const bio = cleanText(body?.bio, 200) || null;
    const row = await upsertProfile({
      wallet,
      username,
      display_name: displayName,
      bio,
      default_currency: parseCurrency(body?.defaultCurrency ?? 'USD'),
      auto_convert: body?.autoConvert === true,
    });
    return NextResponse.json(toPublicProfile(row));
  } catch (e) {
    if (e instanceof InvoiceInputError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof UsernameTakenError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error(e);
    return NextResponse.json({ error: 'Could not save your page.' }, { status: 500 });
  }
}
