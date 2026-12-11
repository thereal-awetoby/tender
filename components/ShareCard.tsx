'use client';

import { useState } from 'react';
import { APP_URL } from '@/lib/config';

export default function ShareCard({
  invoiceId,
  freelancerName,
  amount,
}: {
  invoiceId: string;
  freelancerName: string;
  /** Formatted invoice amount, e.g. "₦150,000.00". */
  amount: string;
}) {
  const url = `${APP_URL}/pay/${invoiceId}`;
  const message = `Invoice from ${freelancerName} for ${amount}. You can pay it with SOL, USDC or any Solana token here: ${url}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(message)}`;
  const email = `mailto:?subject=${encodeURIComponent(`Invoice from ${freelancerName}`)}&body=${encodeURIComponent(message)}`;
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
      await navigator
        .share({ title: `Invoice from ${freelancerName}`, text: `Invoice from ${freelancerName} for ${amount}.`, url })
        .catch(() => undefined);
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
        Send it on{' '}
        <a href={whatsapp} target="_blank" rel="noreferrer">
          WhatsApp
        </a>{' '}
        or by{' '}
        <a href={email}>email</a>. Posting on X? Share it as a{' '}
        <a href={blink} target="_blank" rel="noreferrer">
          Blink
        </a>{' '}
        and your client can pay right from the post.
      </p>
    </section>
  );
}
