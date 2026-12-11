'use client';

import { useState, type FormEvent } from 'react';
import TokenAvatar from './TokenAvatar';
import { formatPrice } from '@/lib/format';
import type { TokenOption } from '@/lib/types';

export default function TokenPicker({
  tokens,
  selected,
  disabled,
  label,
  listedElsewhere = [],
  collapsed = false,
  onSelect,
}: {
  tokens: TokenOption[];
  selected: string | null;
  disabled: boolean;
  /** Heading for the grid, used when the wallet's own tokens are listed above it. */
  label?: string;
  /** Mints the card already offers outside this grid (the wallet's tokens). */
  listedElsewhere?: string[];
  /** Start folded away: the connected wallet already has tokens that can pay. */
  collapsed?: boolean;
  onSelect: (mint: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [showOther, setShowOther] = useState(false);
  const [other, setOther] = useState('');
  const otherSelected =
    !!selected && !tokens.some((t) => t.mint === selected) && !listedElsewhere.includes(selected);
  const pickedHere = !!selected && !listedElsewhere.includes(selected);

  if (collapsed && !open && !pickedHere) {
    return (
      <div>
        <button type="button" className="text-btn" onClick={() => setOpen(true)}>
          Paying from another wallet? Show all tokens
        </button>
      </div>
    );
  }

  function submitOther(e: FormEvent) {
    e.preventDefault();
    const mint = other.trim();
    if (mint) onSelect(mint);
  }

  return (
    <>
      <div className="token-group">
        {label && <p className="group-label">{label}</p>}
        <div className="tokens" role="group" aria-label={label ?? 'Pay with'}>
          {tokens.map((t) => {
            const on = selected === t.mint;
            return (
              <button
                key={t.mint}
                type="button"
                className={`token${on ? ' on' : ''}`}
                aria-pressed={on}
                disabled={disabled}
                onClick={() => onSelect(t.mint)}
              >
                <TokenAvatar symbol={t.symbol} image={t.image} />
                <span className="sym">{t.symbol}</span>
                <span className="price">{formatPrice(t.priceUsd) || 'n/a'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {showOther || otherSelected ? (
        <form className="other-token" onSubmit={submitOther}>
          <input
            className="input input-mono"
            value={other}
            onChange={(e) => setOther(e.target.value)}
            placeholder="Token mint address"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label="Token mint address"
          />
          <button type="submit" className="btn btn-ghost" disabled={disabled || !other.trim()}>
            Check
          </button>
        </form>
      ) : (
        <div>
          <button type="button" className="text-btn" onClick={() => setShowOther(true)}>
            Pay with another token
          </button>
        </div>
      )}
    </>
  );
}
