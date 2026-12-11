'use client';

import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef } from 'react';
import { CloseIcon } from './icons';

/**
 * A pay link as a large QR code, for a client standing in front of you: they scan it with their
 * phone camera and pay on the page it opens. Escape or a tap outside closes it.
 */
export default function QrSheet({
  url,
  amount,
  title,
  onClose,
}: {
  url: string;
  amount: string;
  title: string;
  onClose: () => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus();
    };
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`Scan to pay: ${title}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <span className="sheet-k">Scan to pay</span>
          <button ref={closeButton} type="button" className="icon-btn icon-btn-sm" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <p className="amount amount-md">{amount}</p>
        <p className="sheet-title">{title}</p>
        <div className="sheet-qr">
          <QRCodeSVG value={url} size={232} level="M" marginSize={0} fgColor="#0b0b0a" bgColor="#f1f0ed" />
        </div>
        <p className="sheet-url">{url.replace(/^https?:\/\//, '')}</p>
      </div>
    </div>
  );
}
