'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { VersionedTransaction } from '@solana/web3.js';
import type { WalletPayState } from './PaymentQR';
import PayView from './PayView';
import type { HoldingsState } from './WalletTokens';
import type { HoldingsResult, PaidDetails, PublicInvoice, QuoteResult, StatusResult, TokenOption } from '@/lib/types';
import { BASE_PATH } from '@/lib/config';

const POLL_MS = 3000;
const POLL_AFTER_EXPIRY_MS = 3 * 60_000;
const IDLE_WALLET: WalletPayState = { busy: false, error: null, signature: null };

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export default function PayFlow({
  invoice,
  initialPaid,
  tokens,
  pricesAvailable,
  trackView = false,
  share,
}: {
  invoice: PublicInvoice;
  initialPaid: PaidDetails | null;
  tokens: TokenOption[];
  pricesAvailable: boolean;
  /** Tell the freelancer the client opened the link. */
  trackView?: boolean;
  /** Shown above the checkout right after the freelancer creates the invoice. */
  share?: ReactNode;
}) {
  const [status, setStatus] = useState(invoice.status);
  const [paid, setPaid] = useState<PaidDetails | null>(initialPaid);
  const isPaid = status === 'paid';
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [wallet, setWallet] = useState<WalletPayState>(IDLE_WALLET);
  const [now, setNow] = useState(() => Date.now());
  const [holdings, setHoldings] = useState<HoldingsState>({ status: 'idle' });
  const latestRequest = useRef(0);

  const { publicKey, sendTransaction, wallets } = useWallet();
  const { connection } = useConnection();
  const { setVisible } = useWalletModal();

  const quote = result?.quote ?? null;
  const owner = publicKey ? publicKey.toBase58() : null;
  // The freelancer looking at their own invoice can't pay it from the wallet that receives it.
  const ownWallet = owner === invoice.recipient;

  const checkStatus = useCallback(async () => {
    try {
      const res = await fetch(`${BASE_PATH}/api/invoices/${invoice.id}/status`, { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as StatusResult;
      setStatus(json.status);
      if (json.status === 'paid') setPaid(json.paid);
    } catch {
      // network blip: the next poll tries again
    }
  }, [invoice.id]);

  // A payment may have landed while nobody had the page open (even one signed just before a cancel).
  useEffect(() => {
    if (invoice.status !== 'paid') void checkStatus();
  }, [invoice.status, checkStatus]);

  useEffect(() => {
    if (trackView && invoice.status === 'pending') {
      fetch(`${BASE_PATH}/api/invoices/${invoice.id}/view`, { method: 'POST', keepalive: true }).catch(() => undefined);
    }
  }, [trackView, invoice.id, invoice.status]);

  // With a wallet connected, show which of its tokens can pay.
  useEffect(() => {
    if (!owner || ownWallet || status !== 'pending') {
      setHoldings({ status: 'idle' });
      return;
    }
    let alive = true;
    setHoldings({ status: 'loading' });
    fetch(`${BASE_PATH}/api/invoices/${invoice.id}/holdings?owner=${owner}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        return (await res.json()) as HoldingsResult;
      })
      .then((data) => alive && setHoldings({ status: 'ready', data }))
      .catch(() => alive && setHoldings({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [owner, ownWallet, status, invoice.id]);

  // Countdown for the 5-minute token lock.
  useEffect(() => {
    if (!quote || isPaid) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [quote, isPaid]);

  // Watch the chain while a quote is live, and for a few minutes after (a signed payment can land late).
  useEffect(() => {
    if (!quote || isPaid) return;
    const stopAt = Date.parse(quote.expiresAt) + POLL_AFTER_EXPIRY_MS;
    const t = setInterval(() => {
      if (Date.now() > stopAt) clearInterval(t);
      else void checkStatus();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [quote, isPaid, checkStatus]);

  const requestQuote = useCallback(
    async (mint: string) => {
      const id = ++latestRequest.current;
      setSelected(mint);
      setLoading(true);
      setError(null);
      setResult(null);
      setAcknowledged(false);
      setWallet(IDLE_WALLET);
      try {
        const res = await fetch(`${BASE_PATH}/api/invoices/${invoice.id}/quote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mint }),
        });
        const json = await res.json();
        if (id !== latestRequest.current) return; // a newer selection replaced this one
        if (!res.ok) {
          setError(json.error || 'Could not get a price for this token.');
          if (res.status === 409) void checkStatus();
          return;
        }
        setNow(Date.now());
        setResult(json as QuoteResult);
      } catch {
        if (id === latestRequest.current) setError('Could not reach the server. Check your connection and try again.');
      } finally {
        if (id === latestRequest.current) setLoading(false);
      }
    },
    [invoice.id, checkStatus],
  );

  async function payWithWallet() {
    if (!quote) return;
    if (!publicKey) {
      setVisible(true);
      return;
    }
    setWallet({ busy: true, error: null, signature: null });
    try {
      const res = await fetch(`${BASE_PATH}/api/build-payment-tx/${quote.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account: publicKey.toBase58() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Could not prepare the payment.');
      const tx = VersionedTransaction.deserialize(base64ToBytes(json.transaction));
      const signature = await sendTransaction(tx, connection);
      setWallet({ busy: false, error: null, signature });
      void checkStatus();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'The payment was not sent.';
      setWallet({
        busy: false,
        error: /reject|cancel|declin/i.test(message) ? 'You cancelled the payment in your wallet.' : message,
        signature: null,
      });
    }
  }

  return (
    <PayView
      invoice={invoice}
      tokens={tokens}
      pricesAvailable={pricesAvailable}
      isPaid={isPaid}
      cancelled={status === 'cancelled'}
      paid={paid}
      selected={selected}
      loading={loading}
      error={error}
      result={result}
      now={now}
      acknowledged={acknowledged}
      wallet={wallet}
      walletConnected={!!publicKey}
      ownWallet={ownWallet}
      canConnect={wallets.length > 0}
      holdings={holdings}
      share={status === 'pending' ? share : null}
      onSelect={requestQuote}
      onAcknowledge={setAcknowledged}
      onPayWithWallet={payWithWallet}
      onConnect={() => setVisible(true)}
    />
  );
}
