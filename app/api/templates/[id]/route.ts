import { NextResponse, type NextRequest } from 'next/server';
import { deleteTemplate } from '@/lib/db';
import { getSessionWallet } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const owner = getSessionWallet();
  if (!owner) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });
  try {
    const removed = await deleteTemplate(params.id, owner);
    if (!removed) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not delete the template.' }, { status: 500 });
  }
}
