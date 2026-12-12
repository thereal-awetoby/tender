'use client';

import Link from 'next/link';
import { useState } from 'react';
import CoinGeckoCredit from './CoinGeckoCredit';
import TokenAvatar from './TokenAvatar';
import TokenSearch from './TokenSearch';
import { ArrowIcon, CloseIcon, SearchIcon } from './icons';
import { BASE_PATH, FIAT_CURRENCIES, FIAT_NAMES, type FiatCurrency } from '@/lib/config';
import { formatFiat, formatPrice, formatUtc } from '@/lib/format';
import { formatQty, fromUsd, isFiat, parseAmount, toUsd, type Unit } from '@/lib/rates';
import type { SearchToken, TokenOption } from '@/lib/types';

interface CalcToken {
  mint: string;
  symbol: string;
  name: string | null;
  image: string | null;
  priceUsd: string;
  /** Found with search, so it can be taken off the list again. */
  added: boolean;
}

/** "150000" or "101.47": what the create form accepts. */
const toFormAmount = (n: number) => String(Number(n.toFixed(2)));

/** Any amount in naira, dollars, euros, pounds or a Solana token, in all the others at once. */
export default function RatesCalculator({
  perUsd,
  fetchedAt,
  tokens,
  initialFrom,
  initialAmount,
}: {
  perUsd: Record<FiatCurrency, string> | null;
  fetchedAt: string | null;
  tokens: TokenOption[];
  /** A currency code or a token mint. */
  initialFrom: string;
  initialAmount: string;
}) {
  const [text, setText] = useState(initialAmount);
  const [from, setFrom] = useState(initialFrom);
  const [extra, setExtra] = useState<CalcToken[]>([]);
  const [searching, setSearching] = useState(false);
  const [lookup, setLookup] = useState<'idle' | 'loading' | 'missing'>('idle');

  const listed: CalcToken[] = tokens.flatMap((t) =>
    t.priceUsd ? [{ mint: t.mint, symbol: t.symbol, name: t.name, image: t.image, priceUsd: t.priceUsd, added: false }] : [],
  );
  const all = [...listed, ...extra.filter((e) => !listed.some((l) => l.mint === e.mint))];
  const rates = perUsd ?? ({ USD: '1' } as Record<FiatCurrency, string>);
  const fiats = FIAT_CURRENCIES.filter((c) => Number(rates[c]) > 0);

  const unitFor = (key: string): Unit | null => {
    if (isFiat(key)) return Number(rates[key]) > 0 ? { kind: 'fiat', code: key } : null;
    const t = all.find((x) => x.mint === key);
    return t ? { kind: 'token', mint: t.mint, symbol: t.symbol, priceUsd: t.priceUsd } : null;
  };

  const amount = parseAmount(text);
  const fromUnit: Unit = unitFor(from) ?? { kind: 'fiat', code: 'USD' };
  const fromKey = fromUnit.kind === 'fiat' ? fromUnit.code : fromUnit.mint;
  const usd = amount != null ? toUsd(amount, fromUnit, rates) : null;

  const invoiceHref =
    amount != null && amount > 0 && usd != null
      ? fromUnit.kind === 'fiat'
        ? `/create?amount=${toFormAmount(amount)}&currency=${fromUnit.code}`
        : `/create?amount=${toFormAmount(usd)}&currency=USD`
      : null;

  function add(t: Omit<CalcToken, 'added'>) {
    setExtra((list) =>
      list.some((x) => x.mint === t.mint) || listed.some((x) => x.mint === t.mint) ? list : [...list, { ...t, added: true }],
    );
    setSearching(false);
    setLookup('idle');
  }

  async function onPick(mint: string, found?: SearchToken) {
    if (found) return add(found);
    setLookup('loading');
    try {
      const res = await fetch(`${BASE_PATH}/api/tokens/search?q=${encodeURIComponent(mint)}`);
      const json = res.ok ? ((await res.json()) as { tokens: SearchToken[] }) : { tokens: [] };
      const t = json.tokens.find((x) => x.mint === mint);
      if (t) add(t);
      else setLookup('missing');
    } catch {
      setLookup('missing');
    }
  }

  function remove(mint: string) {
    setExtra((list) => list.filter((x) => x.mint !== mint));
    if (from === mint) setFrom('USD');
  }

  return (
    <section className="card calc">
      <div className="card-head">
        <h2 className="card-title">Converter</h2>
        {fetchedAt && <span className="count">As of {formatUtc(fetchedAt).split(', ')[1]}</span>}
      </div>

      <div className="calc-input">
        <input
          className="input calc-amount"
          inputMode="decimal"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Amount"
          aria-invalid={text.trim() !== '' && amount == null ? true : undefined}
          autoComplete="off"
        />
        <select className="select calc-unit" value={fromKey} onChange={(e) => setFrom(e.target.value)} aria-label="Convert from">
          <optgroup label="Currencies">
            {fiats.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </optgroup>
          <optgroup label="Tokens">
            {all.map((t) => (
              <option key={t.mint} value={t.mint}>
                {t.symbol}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      {text.trim() !== '' && amount == null && <p className="form-error">Enter a number, like 150000 or 25.50.</p>}
      {!perUsd && <p className="hint-line">Currency rates are unavailable right now. Token prices still work in dollars.</p>}

      <p className="group-label">Currencies</p>
      <ul className="calc-list">
        {fiats
          .filter((c) => c !== fromKey)
          .map((c) => {
            const v = usd != null ? fromUsd(usd, { kind: 'fiat', code: c }, rates) : null;
            return (
              <li key={c} className="calc-row">
                <span className="calc-code">{c}</span>
                <span className="calc-name">{FIAT_NAMES[c]}</span>
                <span className="calc-val">{v != null ? formatFiat(v, c) : '–'}</span>
              </li>
            );
          })}
      </ul>

      <p className="group-label">Solana tokens</p>
      <ul className="calc-list">
        {all
          .filter((t) => t.mint !== fromKey)
          .map((t) => {
            const v = usd != null ? fromUsd(usd, { kind: 'token', mint: t.mint, symbol: t.symbol, priceUsd: t.priceUsd }, rates) : null;
            return (
              <li key={t.mint} className={`calc-item${t.added ? ' added' : ''}`}>
                <Link href={`/tokens/${t.mint}`} className="calc-row calc-link">
                  <TokenAvatar symbol={t.symbol} image={t.image} size="sm" />
                  <span className="calc-name">
                    <span className="sym">{t.symbol}</span>
                    <span className="calc-price">{formatPrice(t.priceUsd)}</span>
                  </span>
                  <span className="calc-val">{v != null ? formatQty(v) : '–'}</span>
                </Link>
                {t.added && (
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm icon-btn-quiet"
                    aria-label={`Remove ${t.symbol}`}
                    onClick={() => remove(t.mint)}
                  >
                    <CloseIcon size={16} />
                  </button>
                )}
              </li>
            );
          })}
      </ul>

      {searching ? (
        <div className="calc-search">
          <TokenSearch selected={null} disabled={lookup === 'loading'} autoFocus onSelect={onPick} />
          {lookup === 'missing' && <p className="hint-line">CoinGecko has no price for that token.</p>}
          <button type="button" className="text-btn" onClick={() => setSearching(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" className="text-btn with-icon calc-add" onClick={() => setSearching(true)}>
          <SearchIcon size={18} />
          Add a token
        </button>
      )}

      <div className="calc-foot">
        {invoiceHref ? (
          <Link href={invoiceHref} className="btn btn-primary">
            Invoice this amount
            <ArrowIcon />
          </Link>
        ) : (
          <button type="button" className="btn btn-primary" disabled>
            Invoice this amount
          </button>
        )}
        <CoinGeckoCredit />
      </div>
    </section>
  );
}
