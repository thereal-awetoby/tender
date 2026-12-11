'use client';

import { useState } from 'react';
import { APP_URL } from '@/lib/config';

export default function ShareCard({ invoiceId }: { invoiceId: string }) {
  const url = `${APP_URL}/pay/${invoiceId}`;
  const blink = `https://dial.to/?action=${encodeURIComponent(`solana-action:${APP_URL}/api/actions/pay/${invoiceId}`)}`;
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked; the link is still on screen
    }
  }

  async function share() {
    if (typeof navigator.share === 'function') {
      await navigator.share({ title: 'Invoice', url }).catch(() => undefined);
    } else {
      await copy();
    }
  }

  return (
    <section className="card share">
      <p className="card-title">Invoice created</p>
      <p className="muted small">Send this link to your client. It opens on any phone.</p>
      <div className="share-row">
        <span className="share-url">
          <span>{url.replace(/^https?:\/\//, '')}</span>
        </span>
        <button type="button" className="btn btn-primary" onClick={copy}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
      <button type="button" className="btn btn-ghost btn-block mobile-only" onClick={share}>
        Share link
      </button>
      <p className="share-blink">
        Posting on X? Share it as a{' '}
        <a href={blink} target="_blank" rel="noreferrer">
          Blink
        </a>{' '}
        and your client can pay right from the post.
      </p>
    </section>
  );
}
