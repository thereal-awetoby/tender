'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ANDROID_PACKAGE, BASE_PATH } from '@/lib/config';

type Device = 'android' | 'ios' | 'other';

/** The kind of device the page is open on. Null until the page runs in the browser. */
function useDevice(): Device | null {
  const [device, setDevice] = useState<Device | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) setDevice('android');
    // iPadOS reports a Mac user agent; touch support tells it apart.
    else if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) setDevice('ios');
    else setDevice('other');
  }, []);
  return device;
}

/** The hero's second button: the Android app on Android phones, the walkthrough everywhere else. */
export function HeroSecondary({ appAvailable }: { appAvailable: boolean }) {
  const device = useDevice();
  if (appAvailable && device === 'android') {
    return (
      <Link href="/android" className="btn btn-ghost btn-lg">
        Get the Android app
      </Link>
    );
  }
  return (
    <a href="#how-it-works" className="btn btn-ghost btn-lg">
      How it works
    </a>
  );
}

/** "Android app" in the header. Left out on iPhone and iPad, which can't install an APK. */
export function NavAppLink({ appAvailable }: { appAvailable: boolean }) {
  const device = useDevice();
  // Rendered from the start so the header doesn't shift; only iPhone and iPad drop it once known.
  if (!appAvailable || device === 'ios') return null;
  return (
    <Link href="/android" className="nav-app">
      Android app
    </Link>
  );
}

/**
 * On an Android phone, offers to open this invoice in the Tender app. Without the app installed,
 * Android opens the install page instead.
 */
export function OpenInApp({ invoiceId }: { invoiceId: string }) {
  const device = useDevice();
  if (device !== 'android') return null;
  const fallback = encodeURIComponent(`${window.location.origin}${BASE_PATH}/android`);
  const href = `intent://pay/${encodeURIComponent(invoiceId)}#Intent;scheme=tender;package=${ANDROID_PACKAGE};S.browser_fallback_url=${fallback};end`;
  return (
    <div className="open-app">
      <p>Pay in the Tender app.</p>
      <a href={href} className="btn btn-ghost btn-sm">
        Open in app
      </a>
    </div>
  );
}
