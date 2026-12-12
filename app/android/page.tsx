import type { Metadata } from 'next';
import Link from 'next/link';
import AndroidApp from '@/components/AndroidApp';
import { APK_URL, APP_URL } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Android app',
  description: 'Tender for Android. Made for Solana Seeker, and works on any Android phone with a Solana wallet.',
};

const STEPS = [
  {
    n: '1',
    t: 'Download',
    d: 'Tap Download the APK on your phone, or scan the code from a computer. Your browser may ask you to confirm.',
  },
  {
    n: '2',
    t: 'Install',
    d: 'Open the file and tap Install. The first time, Android asks you to allow installs from your browser.',
  },
  {
    n: '3',
    t: 'Connect',
    d: 'Open Tender and tap Connect wallet. Approve in your wallet, then sign in to see your invoices.',
  },
];

export default function AndroidPage() {
  return (
    <div className="page-quiet">
      <header className="wrap page-head">
        <p className="eyebrow">Android app</p>
        <h1 className="page-title">Tender for Android</h1>
        <p className="page-sub">
          Made for Solana Seeker, and works on any Android phone with a Solana wallet. Create invoices, scan a
          client&apos;s code, pay with any token and get an alert the moment you&apos;re paid.
        </p>
      </header>

      <div className="wrap page-body android-page">
        {APK_URL ? (
          <AndroidApp
            link={`${APP_URL}/apk`}
            title="Download"
            lede="Tender isn't on Google Play yet, so the app installs from your browser."
            installHelp={false}
          />
        ) : (
          <p className="notice">The download isn&apos;t up yet. Everything the app does also works here on the web.</p>
        )}

        <div className="steps">
          {STEPS.map((s) => (
            <div key={s.n} className="card step">
              <div className="step-num">{s.n}</div>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </div>
          ))}
        </div>

        <section className="card android-notes">
          <h2 className="card-title">Good to know</h2>
          <ul>
            <li>
              The app connects to your wallet through Mobile Wallet Adapter. Seeker&apos;s built-in wallet works, and
              so do Phantom and Solflare.
            </li>
            <li>Signing in signs a short message in your wallet. It is free and sends no transaction.</li>
            <li>
              On a Seeker, the app shows your .skr name and checks for the Seeker Genesis Token in your wallet.
            </li>
            <li>
              On iPhone or a computer, use Tender in the browser. <Link href="/create">Create an invoice</Link>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
