'use client';

import { useState, type FormEvent } from 'react';
import TokenAvatar from './TokenAvatar';
import { formatPrice } from '@/lib/format';
import type { TokenOption } from '@/lib/types';

export default function TokenPicker({
  tokens,
  selected,
  disabled,
  onSelect,
}: {
  tokens: TokenOption[];
  selected: string | null;
  disabled: boolean;
  onSelect: (mint: string) => void;
}) {
  const [showOther, setShowOther] = useState(false);
  const [other, setOther] = useState('');
  const otherSelected = !!selected && !tokens.some((t) => t.mint === selected);

  function submitOther(e: FormEvent) {
    e.preventDefault();
    const mint = other.trim();
    if (mint) onSelect(mint);
  }

  return (
    <>
      <div className="tokens" role="group" aria-label="Pay with">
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
