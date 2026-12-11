'use client';

import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { VersionedTransaction } from '@solana/web3.js';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckIcon, CloseIcon, ExternalIcon } from './icons';
import { SOL_MINT, type FiatCurrency } from '@/lib/config';
import { formatFiat, formatTokenAmount, shortAddress } from '@/lib/format';
import { formatUnits, parseUnits } from '@/lib/rate-lock';
import type { WalletAsset } from '@/lib/types';

const BOOK_KEY = 'tender.addresses';
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const SOL_KEEP = BigInt(2_000_000); // matches the server: 0.002 SOL stays for fees

interface Saved {
  label: string;
  address: string;
}

function readBook(): Saved[] {
  try {
    const list = JSON.parse(localStorage.getItem(BOOK_KEY) ?? '[]') as Saved[];
    return Array.isArray(list) ? list.filter((s) => ADDRESS.test(s?.address) && typeof s?.label === 'string') : [];
  } catch {
    return [];
  }
}

function writeBook(list: Saved[]) {
  try {
    localStorage.setItem(BOOK_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // storage blocked: the address just isn't remembered
  }
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Raw units for a typed amount, or null if it isn't a positive number with at most `decimals` places. */
function toRaw(text: string, decimals: number): bigint | null {
  const clean = text.replace(/[,\s]/g, '');
  if (!/^\d{1,20}(\.\d{1,18})?$/.test(clean) || (clean.split('.')[1] ?? '').length > decimals) return null;
  const raw = parseUnits(clean, decimals);
  return raw > BigInt(0) ? raw : null;
}

type Phase = 'idle' | 'preparing' | 'signing' | 'confirming' | 'sent';

/**
 * Sends SOL or a token from the signed-in wallet: to an exchange, an off-ramp, or anyone.
 * The server builds and test-runs the transfer; the wallet app signs it.
 */
export default function SendCard({
  owner,
  assets,
  mint,
  onMint,
  focusKey,
  currency,
  rate,
}: {
  owner: string;
  assets: WalletAsset[];
  mint: string;
  onMint: (mint: string) => void;
  /** Changes when another card asks to start a transfer here. */
  focusKey: number;
  currency: FiatCurrency;
  rate: number;
}) {
  const router = useRouter();
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const { setVisible } = useWalletModal();

  const [amount, setAmount] = useState('');
  const [to, setTo] = useState('');
  const [label, setLabel] = useState('');
  const [book, setBook] = useState<Saved[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ signature: string; text: string; confirmed: boolean } | null>(null);
  const card = useRef<HTMLElement>(null);
  const amountInput = useRef<HTMLInputElement>(null);

  useEffect(() => setBook(readBook()), []);
  useEffect(() => {
    if (focusKey === 0) return;
    card.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    amountInput.current?.focus({ preventScroll: true });
  }, [focusKey]);

  const asset = assets.find((a) => a.mint === mint) ?? assets[0];
  if (!asset) return null;

  const balance = BigInt(asset.amountRaw);
  const max = asset.mint === SOL_MINT ? (balance > SOL_KEEP ? balance - SOL_KEEP : BigInt(0)) : balance;
  const raw = toRaw(amount, asset.decimals);
  const toKey = to.trim();
  const toOk = ADDRESS.test(toKey) && toKey !== owner;
  const saved = book.find((b) => b.address === toKey);
  const tooMuch = raw != null && raw > max;
  const busy = phase === 'preparing' || phase === 'signing' || phase === 'confirming';
  const worth = raw != null ? (Number(formatUnits(raw, asset.decimals)) * Number(asset.priceUsd) * rate) : null;

  function pickMint(next: string) {
    onMint(next);
    setAmount('');
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (raw == null || !toOk || tooMuch) return;
    if (!publicKey) {
      setError(`Connect ${shortAddress(owner)} to send.`);
      setVisible(true);
      return;
    }
    if (publicKey.toBase58() !== owner) {
      setError(`Your wallet app is on ${shortAddress(publicKey.toBase58())}. Switch it to ${shortAddress(owner)} to send from this dashboard.`);
      return;
    }

    setPhase('preparing');
    try {
      const res = await fetch('/api/wallet/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mint: asset.mint, amount: formatUnits(raw, asset.decimals), to: toKey, symbol: asset.symbol }),
      });
      const plan = (await res.json()) as { transaction?: string; lastValidBlockHeight?: number; error?: string };
      if (!res.ok || !plan.transaction) throw new Error(plan.error || 'Could not prepare the transfer.');

      const tx = VersionedTransaction.deserialize(base64ToBytes(plan.transaction));
      setPhase('signing');
      const signature = await sendTransaction(tx, connection);
      const text = `${formatTokenAmount(raw, asset.decimals, 'down')} ${asset.symbol} to ${saved?.label ?? shortAddress(toKey)}`;

      if (label.trim() && !saved) {
        const next = [{ label: label.trim().slice(0, 24), address: toKey }, ...book.filter((b) => b.address !== toKey)];
        setBook(next);
        writeBook(next);
      }

      setPhase('confirming');
      let confirmed = false;
      try {
        const result = await connection.confirmTransaction(
          { signature, blockhash: tx.message.recentBlockhash, lastValidBlockHeight: plan.lastValidBlockHeight ?? 0 },
          'confirmed',
        );
        if (result.value.err) throw new Error('The transfer failed on the network. Nothing was sent.');
        confirmed = true;
      } catch (err) {
        if (err instanceof Error && /failed on the network/.test(err.message)) throw err;
        // Not confirmed in time: it may still land. Solscan has the final word.
      }
      setSent({ signature, text, confirmed });
      setPhase('sent');
      setAmount('');
      setTo('');
      setLabel('');
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The transfer was not sent.';
      setError(/reject|cancel|declin/i.test(message) ? 'You cancelled the transfer in your wallet.' : message);
      setPhase('idle');
    }
  }

  function forget(address: string) {
    const next = book.filter((b) => b.address !== address);
    setBook(next);
    writeBook(next);
  }

  return (
    <section className="card send" id="send" ref={card}>
      <div className="card-head">
        <h2 className="card-title">Send</h2>
        <span className="count">From this wallet</span>
      </div>

      {phase === 'sent' && sent ? (
        <div className="send-done" role="status">
          <span className="send-done-icon">
            <CheckIcon />
          </span>
          <p className="send-done-text">
            {sent.confirmed ? 'Sent' : 'Submitted'} {sent.text}.
          </p>
          <div className="send-done-actions">
            <a className="text-btn with-icon" href={`https://solscan.io/tx/${sent.signature}`} target="_blank" rel="noreferrer">
              <ExternalIcon size={16} />
              Solscan
            </a>
            <button type="button" className="text-btn" onClick={() => setPhase('idle')}>
              Send more
            </button>
          </div>
        </div>
      ) : (
        <form className="send-form" onSubmit={submit} noValidate>
          <div className="calc-input">
            <input
              ref={amountInput}
              className="input calc-amount"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-label={`Amount of ${asset.symbol}`}
              aria-invalid={(amount.trim() !== '' && raw == null) || tooMuch ? true : undefined}
              autoComplete="off"
              disabled={busy}
            />
            <select
              className="select calc-unit"
              value={asset.mint}
              onChange={(e) => pickMint(e.target.value)}
              aria-label="Token to send"
              disabled={busy}
            >
              {assets.map((a) => (
                <option key={a.mint} value={a.mint}>
                  {a.symbol}
                </option>
              ))}
            </select>
          </div>
          <div className="send-meta">
            <span>
              {formatTokenAmount(balance, asset.decimals, 'down')} {asset.symbol} here
              {worth != null && worth > 0 && <> · about {formatFiat(worth, currency)}</>}
            </span>
            <button
              type="button"
              className="text-btn"
              disabled={busy || max <= BigInt(0)}
              onClick={() => setAmount(formatUnits(max, asset.decimals))}
            >
              Max
            </button>
          </div>
          {amount.trim() !== '' && raw == null && (
            <p className="form-error">Enter a number with at most {asset.decimals} decimal places.</p>
          )}
          {tooMuch && (
            <p className="form-error">
              {asset.mint === SOL_MINT
                ? `You can send up to ${formatUnits(max, 9)} SOL. The rest pays network fees.`
                : `This wallet holds ${formatTokenAmount(balance, asset.decimals, 'down')} ${asset.symbol}.`}
            </p>
          )}

          <label className="send-label" htmlFor="send-to">
            To
          </label>
          {book.length > 0 && (
            <div className="chips send-book">
              {book.map((b) => (
                <span key={b.address} className={`chip-pair${b.address === toKey ? ' on' : ''}`}>
                  <button type="button" className="chip" onClick={() => setTo(b.address)} disabled={busy} title={b.address}>
                    {b.label}
                  </button>
                  <button
                    type="button"
                    className="chip-x"
                    aria-label={`Forget ${b.label}`}
                    onClick={() => forget(b.address)}
                    disabled={busy}
                  >
                    <CloseIcon size={13} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <textarea
            id="send-to"
            className="input address-input"
            rows={2}
            placeholder="Paste a Solana address"
            value={to}
            onChange={(e) => setTo(e.target.value.replace(/\s+/g, ''))}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            disabled={busy}
          />
          {toKey !== '' && !ADDRESS.test(toKey) && <p className="form-error">That is not a Solana address.</p>}
          {toKey === owner && <p className="form-error">That is this wallet.</p>}
          {toOk && !saved && (
            <input
              className="input input-sm send-name"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Name it to save it, like Kraken or PAJ"
              aria-label="Name for this address"
              maxLength={24}
              disabled={busy}
            />
          )}

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy || raw == null || !toOk || tooMuch}>
            {phase === 'preparing'
              ? 'Preparing…'
              : phase === 'signing'
                ? 'Approve in your wallet'
                : phase === 'confirming'
                  ? 'Sending…'
                  : raw != null
                    ? `Send ${formatTokenAmount(raw, asset.decimals, 'down')} ${asset.symbol}`
                    : 'Send'}
          </button>
          <p className="note">Check the address before you send. Transfers on Solana can&apos;t be reversed.</p>
        </form>
      )}
    </section>
  );
}
