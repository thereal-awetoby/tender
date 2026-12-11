'use client';

import Link from 'next/link';
import { useState } from 'react';
import CoinGeckoCredit from './CoinGeckoCredit';
import SendCard, { type MoveMode } from './SendCard';
import TokenAvatar from './TokenAvatar';
import { ArrowIcon, BankIcon, ExternalIcon } from './icons';
import { FIAT_CURRENCIES, OFF_RAMPS, USDC_MINT, type FiatCurrency } from '@/lib/config';
import { formatFiat, formatTokenAmount } from '@/lib/format';
import type { WalletAsset } from '@/lib/types';

/** The freelancer's wallet in their own currency, and where to turn USDC into bank money. */
export default function WalletView({
  owner,
  assets,
  perUsd,
  initialCurrency,
}: {
  /** The signed-in wallet. */
  owner: string;
  /** Null when balances couldn't be read. */
  assets: WalletAsset[] | null;
  perUsd: Record<FiatCurrency, string> | null;
  initialCurrency: FiatCurrency;
}) {
  const currencies = perUsd ? FIAT_CURRENCIES.filter((c) => Number(perUsd[c]) > 0) : (['USD'] as FiatCurrency[]);
  const [currency, setCurrency] = useState<FiatCurrency>(
    currencies.includes(initialCurrency) ? initialCurrency : 'USD',
  );
  const rate = currency === 'USD' ? 1 : Number(perUsd?.[currency] ?? 0);
  const total = (assets ?? []).reduce((sum, a) => sum + a.valueUsd, 0);
  const usdc = assets?.find((a) => a.mint === USDC_MINT) ?? null;
  const ramps = currency === 'NGN' ? OFF_RAMPS.NGN : OFF_RAMPS.OTHER;
  const [sendMint, setSendMint] = useState<string>(usdc?.mint ?? assets?.[0]?.mint ?? USDC_MINT);
  const [sendFocus, setSendFocus] = useState(0);
  const [moveMode, setMoveMode] = useState<MoveMode>('send');

  return (
    <div className="app-grid">
      <div className="app-main">
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Balance</h2>
            {currencies.length > 1 && (
              <div className="seg seg-sm" role="group" aria-label="Show in">
                {currencies.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={c === currency ? 'on' : undefined}
                    aria-pressed={c === currency}
                    onClick={() => setCurrency(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>

          {assets == null ? (
            <p className="hint-line">Balances are unavailable right now. Try again in a minute.</p>
          ) : (
            <>
              <div className="rate-now">
                <span className="amount amount-md">{formatFiat(total * rate, currency)}</span>
                {currency !== 'USD' && <span className="rate-chg">{formatFiat(total, 'USD')}</span>}
              </div>
              {assets.length === 0 ? (
                <p className="hint-line wallet-empty">Nothing with a market price in this wallet yet.</p>
              ) : (
                <ul className="calc-list wallet-assets">
                  {assets.map((a) => (
                    <li key={a.mint}>
                      <Link href={`/tokens/${a.mint}`} className="calc-row calc-link">
                        <TokenAvatar symbol={a.symbol} image={a.image} size="sm" />
                        <span className="calc-name">
                          <span className="sym">{a.symbol}</span>
                          <span className="calc-price">{formatTokenAmount(a.amountRaw, a.decimals, 'down')}</span>
                        </span>
                        <span className="calc-val">{formatFiat(a.valueUsd * rate, currency)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <div className="calc-foot">
                <p className="hint-line">At CoinGecko market prices.</p>
                <CoinGeckoCredit />
              </div>
            </>
          )}
        </section>

        {assets && assets.length > 0 && (
          <SendCard
            owner={owner}
            assets={assets}
            mint={sendMint}
            onMint={setSendMint}
            mode={moveMode}
            onMode={setMoveMode}
            focusKey={sendFocus}
            currency={currency}
            rate={rate}
          />
        )}
      </div>

      <aside className="app-aside">
        <section className="card cashout">
          <div className="card-head">
            <h2 className="card-title">Cash out</h2>
            <BankIcon size={20} />
          </div>
          <dl className="kv">
            <div>
              <dt>USDC in this wallet</dt>
              <dd className="mono">{usdc ? formatTokenAmount(usdc.amountRaw, usdc.decimals, 'down') : '0'}</dd>
            </div>
            {currency !== 'USD' && (
              <div>
                <dt>Worth today</dt>
                <dd className="mono">{formatFiat((usdc?.valueUsd ?? 0) * rate, currency)}</dd>
              </div>
            )}
          </dl>

          <p className="group-label cashout-label">{currency === 'NGN' ? 'To a Nigerian bank' : 'To your bank'}</p>
          <ul className="ramp-list">
            {ramps.map((r) => (
              <li key={r.name}>
                <a className="ramp" href={r.url} target="_blank" rel="noreferrer">
                  <span className="ramp-text">
                    <span className="ramp-name">{r.name}</span>
                    <span className="ramp-note">{r.note}</span>
                  </span>
                  <ExternalIcon />
                </a>
              </li>
            ))}
          </ul>

          <ol className="ramp-steps">
            <li>Choose USDC on the Solana network there.</li>
            <li>Send it from this wallet to the address they give you.</li>
            <li>Check the payout amount before you confirm.</li>
          </ol>
          {assets?.some((a) => a.mint !== USDC_MINT) && (
            <button
              type="button"
              className="btn btn-ghost btn-block cashout-send"
              onClick={() => {
                setSendMint(assets.find((a) => a.mint !== USDC_MINT)!.mint);
                setMoveMode('convert');
                setSendFocus((n) => n + 1);
              }}
            >
              Convert other tokens to USDC
            </button>
          )}
          {usdc && (
            <button
              type="button"
              className="btn btn-ghost btn-block cashout-send"
              onClick={() => {
                setSendMint(usdc.mint);
                setMoveMode('send');
                setSendFocus((n) => n + 1);
              }}
            >
              Send USDC
              <ArrowIcon />
            </button>
          )}
          <p className="note">Tender never holds your money. Each service sets its own rate and fees.</p>
        </section>
      </aside>
    </div>
  );
}
