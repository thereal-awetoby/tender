'use client';

import { QRCodeSVG } from 'qrcode.react';

/** Download section for the Android app, shown on the landing page when NEXT_PUBLIC_APK_URL is set. */
export default function AndroidApp({ url }: { url: string }) {
  return (
    <section className="section" id="android">
      <div className="wrap">
        <div className="app-panel reveal">
          <div className="app-copy">
            <p className="eyebrow">Android</p>
            <h2 className="section-title">Tender on your phone.</h2>
            <p className="section-lede">
              Built for Solana Seeker and any Android phone with a Solana wallet. Pay through Mobile Wallet Adapter, scan
              invoices with the camera or shake the phone to scan, and get an alert when a client pays.
            </p>
            <div className="app-actions">
              <a href={url} className="btn btn-primary btn-lg">
                Download the APK
              </a>
            </div>
          </div>
          <div className="app-qr">
            <div className="app-qr-code">
              <QRCodeSVG value={url} size={164} level="M" marginSize={0} fgColor="#0b0b0a" bgColor="#f1f0ed" />
            </div>
            <span>Scan with your Android phone</span>
          </div>
        </div>
      </div>
    </section>
  );
}
