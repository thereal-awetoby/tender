'use client';

import { useState } from 'react';
import { CheckIcon, CopyIcon } from './icons';

/** An icon button that copies `text`, showing a tick for two seconds. */
export default function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked; the text is on screen
    }
  }

  return (
    <button
      type="button"
      className={`icon-btn icon-btn-sm${copied ? ' is-done' : ''}`}
      aria-label={copied ? 'Copied' : label}
      data-tip={copied ? 'Copied' : label}
      onClick={copy}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </button>
  );
}
