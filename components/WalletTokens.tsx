'use client';

import { useState } from 'react';
import { ChevronDownIcon, WalletIcon } from './icons';
import TokenAvatar from './TokenAvatar';
import { formatFiat, formatTokenDisplay } from '@/lib/format';
import { formatUnits, pow10 } from '@/lib/rate-lock';
import type { Holding, HoldingsResult } from '@/lib/types';

export type HoldingsState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; data: HoldingsResult }
  | { status: 'error' };

const SHOWN = 5;

/** "2.4103", "14.2M": a balance never reads higher than it is. */
function balanceLabel(h: Holding): string {
  const raw = BigInt(h.amountRaw);
  if (raw / pow10(h.decimals) >= BigInt(1_000_000)) {
    return new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
      roundingMode: 'floor',
    } as Intl.NumberFormatOptions).format(Number(formatUnits(raw, h.decimals)));
  }
  return formatTokenDisplay(raw, h.decimals, h.symbol, 'down');
}

/** The payer's own tokens, priced, with the ones that can pay this invoice first. */
export default function WalletTokens({
  state,
  connected,
  ownWallet,
  canConnect,
  selected,
  disabled,
  onSelect,
  onConnect,
}: {
  state: HoldingsState;
  connected: boolean;
  /** The connected wallet is the one this invoice pays. */
  ownWallet: boolean;
  /** A wallet is installed in this browser. */
  canConnect: boolean;
  selected: string | null;
  disabled: boolean;
  onSelect: (mint: string) => void;
  onConnect: () => void;
}) {
  const [showAll, setShowAll] = useState(false);

  if (!connected) {
    if (!canConnect) return null;
    return (
      <div className="wallet-hint">
        <p>See which of your tokens can pay this.</p>
        <button type="button" className="text-btn with-icon" onClick={onConnect}>
          <WalletIcon size={16} />
          Connect wallet
        </button>
      </div>
    );
  }

  if (ownWallet) {
    return <p className="hint-line">This is the wallet that gets paid. Your client pays from their own wallet.</p>;
  }

  if (state.status === 'idle' || state.status === 'loading') {
    return (
      <p className="loading">
        <span className="spinner" />
        Reading your wallet
      </p>
    );
  }

  if (state.status === 'error') {
    return <p className="hint-line">Could not read this wallet&apos;s balances. You can still pick a token below.</p>;
  }

  const { holdings, lowSol } = state.data;
  const shown = showAll ? holdings : holdings.slice(0, SHOWN);

  return (
    <div className="holdings">
      <p className="group-label">In your wallet</p>
      {holdings.length === 0 ? (
        <p className="hint-line">No tokens with a market price in this wallet.</p>
      ) : (
        <ul className="hold-list">
          {shown.map((h) => {
            const on = selected === h.mint;
            return (
              <li key={h.mint}>
                <button
                  type="button"
                  className={`hold${on ? ' on' : ''}${h.enough ? '' : ' short'}`}
                  aria-pressed={on}
                  disabled={disabled || !h.enough}
                  onClick={() => onSelect(h.mint)}
                >
                  <TokenAvatar symbol={h.symbol} image={h.image} />
                  <span className="hold-main">
                    <span className="sym">{h.symbol}</span>
                    <span className="amt">
                      {balanceLabel(h)} {h.symbol}
                    </span>
                  </span>
                  <span className="hold-end">
                    <span className="val">{formatFiat(h.valueUsd, 'USD')}</span>
                    {!h.enough && <span className="why">Not enough</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {holdings.length > SHOWN && (
        <button type="button" className="text-btn with-icon hold-more" onClick={() => setShowAll((v) => !v)}>
          <span className={showAll ? 'flip' : undefined}>
            <ChevronDownIcon size={16} />
          </span>
          {showAll ? 'Show fewer' : `Show ${holdings.length - SHOWN} more`}
        </button>
      )}
      {lowSol && (
        <p className="hint-line">Low on SOL: every payment needs a little for the network fee.</p>
      )}
    </div>
  );
}
