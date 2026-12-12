import { NextResponse } from 'next/server';
import { APK_URL, APP_URL } from '@/lib/config';

export const dynamic = 'force-dynamic';

/** A short link to the newest Android build. Until one is set it opens the install page. */
export function GET() {
  return NextResponse.redirect(APK_URL ?? `${APP_URL}/android`, 302);
}
