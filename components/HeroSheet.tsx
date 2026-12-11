'use client';

import { useEffect, useState } from 'react';
import TokenAvatar from './TokenAvatar';
import { SOL_MINT } from '@/lib/config';
import { formatTokenAmount } from '@/lib/format';
import { tokenAmountForUsd } from '@/lib/rate-lock';
import type { TokenOption } from '@/lib/types';

const INVOICE_USD_MICROS = BigInt(250_000_000);
const HOLD_SECONDS = 300;
const DECIMALS = 6; // display only: the same scale in and out

/**
 * The landing page's picture of the product: an invoice as the client sees it. The client's
 * choice moves across the tokens every few seconds, each priced live from CoinGecko, while the
 * five-minute hold counts down. Still for anyone who asks for reduced motion.
 */
export default function HeroSheet({ tokens }: { tokens: TokenOption[] }) {
  const priced = tokens.slice(0, 4).filter((t) => t.priceUsd);
  const shown = priced.length > 0 ? priced : tokens.filter((t) => t.mint === SOL_MINT).slice(0, 1);
  const [pick, setPick] = useState(0);
  const [left, setLeft] = useState(292);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const next = setInterval(() => setPick((n) => (n + 1) % Math.max(1, shown.length)), 2800);
    const tick = setInterval(() => setLeft((s) => (s <= 1 ? HOLD_SECONDS : s - 1)), 1000);
    return () => {
      clearInterval(next);
      clearInterval(tick);
    };
  }, [shown.length]);

  const chosen = shown[pick] ?? shown[0];
  const price = chosen?.priceUsd ?? '142.5';
  const amount = formatTokenAmount(tokenAmountForUsd(INVOICE_USD_MICROS, price, DECIMALS), DECIMALS);
  const symbol = chosen?.symbol ?? 'SOL';
  const time = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;

  return (
    <div className="sheet hero-sheet" aria-hidden="true">
      <div className="sheet-top">
        <span className="sheet-k">Invoice · 7HK2QXV9MP</span>
        <span className="status status-due">Due</span>
      </div>
      <div className="preview-head">
        <p className="sheet-from">Ada Okafor Studio</p>
        <p className="muted small">Brand identity, final files</p>
      </div>
      <p className="amount amount-lg">$250.00</p>
      <div className="tokens">
        {tokens.slice(0, 4).map((t) => (
          <div key={t.mint} className={`token${t.mint === chosen?.mint ? ' on' : ''}`}>
            <TokenAvatar symbol={t.symbol} image={t.image} />
            <span className="sym">{t.symbol}</span>
          </div>
        ))}
      </div>
      <div className="lock">
        <div className="lock-top">
          <div>
            <p className="k">You pay</p>
            <div key={symbol} className="lock-amount swap-in">
              <span className="amount amount-md">{amount}</span>
              <span className="sym">{symbol}</span>
            </div>
          </div>
          <div className="lock-time">
            <p className="k">Held for</p>
            <p className="t">{time}</p>
          </div>
        </div>
        <div className="progress">
          <span style={{ width: `${(left / HOLD_SECONDS) * 100}%` }} />
        </div>
        <p>Invoice value locked at $250.00 when it was created.</p>
      </div>
      <span className="btn btn-primary btn-lg btn-block">Open in wallet app</span>
    </div>
  );
}
