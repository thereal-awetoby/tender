'use client';

import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';

/** Download panel for the Android app: a button on the phone, a QR code to reach it from a computer. */
export default function AndroidApp({
  link,
  eyebrow,
  title,
  lede,
  installHelp = true,
  className,
}: {
  /** The /apk short link. It always points at the newest build. */
  link: string;
  eyebrow?: string;
  title: string;
  lede: string;
  installHelp?: boolean;
  className?: string;
}) {
  return (
    <div className={className ? `app-panel ${className}` : 'app-panel'}>
      <div className="app-copy">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2 className="section-title">{title}</h2>
        <p className="section-lede">{lede}</p>
        <div className="app-actions">
          <a href={link} className="btn btn-primary btn-lg">
            Download the APK
          </a>
          {installHelp ? (
            <Link href="/android" className="btn btn-ghost btn-lg">
              How to install
            </Link>
          ) : null}
        </div>
      </div>
      <div className="app-qr">
        <div className="app-qr-code">
          <QRCodeSVG value={link} size={164} level="M" marginSize={0} fgColor="#0b0b0a" bgColor="#f1f0ed" />
        </div>
        <span>Scan with your Android phone</span>
      </div>
    </div>
  );
}
