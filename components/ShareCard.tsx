'use client';

import { useState } from 'react';
import { BoltIcon, ChatIcon, CheckIcon, CopyIcon, MailIcon, ShareIcon } from './icons';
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
      <div className="copy-field">
        <span className="copy-text">{url.replace(/^https?:\/\//, '')}</span>
        <button
          type="button"
          className={copied ? 'icon-btn icon-btn-quiet tip-end is-done' : 'icon-btn icon-btn-quiet tip-end'}
          aria-label="Copy link"
          data-tip={copied ? 'Copied' : 'Copy link'}
          onClick={copy}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
      </div>
      <div className="chips">
        <a className="chip" href={whatsapp} target="_blank" rel="noreferrer">
          <ChatIcon size={16} />
          WhatsApp
        </a>
        <a className="chip" href={email}>
          <MailIcon size={16} />
          Email
        </a>
        <a className="chip" href={blink} target="_blank" rel="noreferrer" title="Your client can pay from a post on X">
          <BoltIcon size={16} />
          Blink
        </a>
        <button type="button" className="chip mobile-only" onClick={share}>
          <ShareIcon size={16} />
          Share
        </button>
      </div>
    </section>
  );
}
