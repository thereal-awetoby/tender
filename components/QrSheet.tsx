'use client';

import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useRef, useState } from 'react';
import { CloseIcon, DownloadIcon, ShareIcon } from './icons';

/** The code on a light card with the amount, what it's for and the link, as a PNG to share or save. */
async function cardPng(svg: SVGSVGElement, amount: string, title: string, link: string): Promise<Blob> {
  const W = 720;
  const H = 900;
  const Q = 480;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.fillStyle = '#f1f0ed';
  ctx.fillRect(0, 0, W, H);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('qr'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0b0b0a';
  ctx.font = '600 56px system-ui, -apple-system, sans-serif';
  ctx.fillText(amount, W / 2, 104, W - 80);
  ctx.fillStyle = '#55534e';
  ctx.font = '400 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(title.length > 44 ? `${title.slice(0, 43)}…` : title, W / 2, 150, W - 80);
  ctx.drawImage(img, (W - Q) / 2, 190, Q, Q);
  ctx.fillStyle = '#0b0b0a';
  ctx.font = '500 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('Scan to pay with any Solana token', W / 2, 740, W - 80);
  ctx.fillStyle = '#55534e';
  ctx.font = '400 24px ui-monospace, Menlo, monospace';
  ctx.fillText(link.replace(/^https?:\/\//, ''), W / 2, 790, W - 80);
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('tender', W / 2, 860);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'),
  );
}

function save(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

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
  const qrBox = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState<string | null>(null);
  const fileName = `tender-${url.split('/').pop() ?? 'invoice'}.png`;

  async function image(): Promise<Blob | null> {
    const svg = qrBox.current?.querySelector('svg');
    return svg ? cardPng(svg, amount, title, url).catch(() => null) : null;
  }

  /** The phone's share sheet with the QR image and the link; on a computer, saves the image and copies the link. */
  async function share() {
    setNote(null);
    const text = `${title}: ${amount}. Pay with any Solana token: ${url}`;
    try {
      const blob = await image();
      const file = blob ? new File([blob], fileName, { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
      if (typeof navigator.share === 'function') {
        await navigator.share({ text, url });
        return;
      }
      if (blob) save(blob, fileName);
      await navigator.clipboard?.writeText(url).catch(() => undefined);
      setNote('Image saved and link copied.');
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setNote('Could not share from this browser. Save the image instead.');
    }
  }

  async function saveImage() {
    const blob = await image();
    if (blob) save(blob, fileName);
    else setNote('Could not make the image in this browser.');
  }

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
        <div className="sheet-qr" ref={qrBox}>
          <QRCodeSVG value={url} size={232} level="M" marginSize={0} fgColor="#0b0b0a" bgColor="#f1f0ed" />
        </div>
        <p className="sheet-url">{url.replace(/^https?:\/\//, '')}</p>
        <div className="sheet-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={share}>
            <ShareIcon size={18} />
            Share
          </button>
          <button type="button" className="icon-btn icon-btn-lg" aria-label="Save image" data-tip="Save image" onClick={saveImage}>
            <DownloadIcon />
          </button>
        </div>
        {note && (
          <p className="sheet-note" role="status">
            {note}
          </p>
        )}
      </div>
    </div>
  );
}
