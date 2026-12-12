'use client';

import { useEffect, useState, type FormEvent } from 'react';
import TokenAvatar from './TokenAvatar';
import { formatCompactUsd, formatPrice } from '@/lib/format';
import type { SearchToken } from '@/lib/types';
import { BASE_PATH } from '@/lib/config';

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; query: string; tokens: SearchToken[] }
  | { status: 'error' };

/** Find any Solana token by name, ticker or mint address (CoinGecko on-chain search). */
export default function TokenSearch({
  selected,
  disabled,
  autoFocus = false,
  onSelect,
}: {
  selected: string | null;
  disabled: boolean;
  autoFocus?: boolean;
  /** The token comes along when it was picked from the results; a pasted address arrives alone. */
  onSelect: (mint: string, token?: SearchToken) => void;
}) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState<SearchState>({ status: 'idle' });
  const q = query.trim();
  const isAddress = ADDRESS.test(q);

  useEffect(() => {
    if (q.length < 2) {
      setState({ status: 'idle' });
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setState({ status: 'loading' });
      fetch(`${BASE_PATH}/api/tokens/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then(async (res) => {
          if (!res.ok) throw new Error(String(res.status));
          return (await res.json()) as { tokens: SearchToken[] };
        })
        .then((json) => setState({ status: 'done', query: q, tokens: json.tokens }))
        .catch(() => {
          if (!ctrl.signal.aborted) setState({ status: 'error' });
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (isAddress) onSelect(q);
    else if (state.status === 'done' && state.tokens.length > 0) onSelect(state.tokens[0].mint, state.tokens[0]);
  }

  return (
    <div className="token-search">
      <form className="other-token" onSubmit={submit} role="search">
        <input
          className="input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Token name, ticker or address"
          aria-label="Search for a Solana token"
          autoFocus={autoFocus}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          enterKeyHint="search"
        />
        {isAddress && (
          <button type="submit" className="btn btn-ghost" disabled={disabled}>
            Use address
          </button>
        )}
      </form>

      {state.status === 'loading' && (
        <p className="loading">
          <span className="spinner" />
          Searching
        </p>
      )}
      {state.status === 'error' && (
        <p className="hint-line">Search is unavailable right now. You can still paste the token&apos;s mint address.</p>
      )}
      {state.status === 'done' && state.tokens.length === 0 && !isAddress && (
        <p className="hint-line">No Solana token matches &ldquo;{state.query}&rdquo;.</p>
      )}
      {state.status === 'done' && state.tokens.length > 0 && (
        <ul className="hold-list" aria-label="Matching tokens">
          {state.tokens.map((t) => {
            const on = selected === t.mint;
            return (
              <li key={t.mint}>
                <button
                  type="button"
                  className={`hold${on ? ' on' : ''}`}
                  aria-pressed={on}
                  disabled={disabled}
                  onClick={() => onSelect(t.mint, t)}
                >
                  <TokenAvatar symbol={t.symbol} image={t.image} />
                  <span className="hold-main">
                    <span className="sym">{t.symbol}</span>
                    <span className="amt">{t.name ?? t.mint}</span>
                  </span>
                  <span className="hold-end">
                    <span className="val">{formatPrice(t.priceUsd)}</span>
                    <span className="why">{formatCompactUsd(t.liquidityUsd)} liquidity</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
