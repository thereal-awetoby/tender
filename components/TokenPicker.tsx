'use client';

import { useState } from 'react';
import { ChevronDownIcon, SearchIcon } from './icons';
import TokenAvatar from './TokenAvatar';
import TokenSearch from './TokenSearch';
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
  const otherSelected =
    !!selected && !tokens.some((t) => t.mint === selected) && !listedElsewhere.includes(selected);
  const pickedHere = !!selected && !listedElsewhere.includes(selected);

  if (collapsed && !open && !pickedHere) {
    return (
      <div>
        <button type="button" className="text-btn with-icon" onClick={() => setOpen(true)}>
          <ChevronDownIcon size={16} />
          Show all tokens
        </button>
      </div>
    );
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
        <TokenSearch selected={selected} disabled={disabled} autoFocus={showOther} onSelect={onSelect} />
      ) : (
        <div>
          <button type="button" className="text-btn with-icon" onClick={() => setShowOther(true)}>
            <SearchIcon size={16} />
            Find another token
          </button>
        </div>
      )}
    </>
  );
}
