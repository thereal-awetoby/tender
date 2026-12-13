'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWallet } from '@solana/wallet-adapter-react';
import WalletButton from './WalletButton';
import { BASE_PATH } from '@/lib/config';

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/** Connects nothing by itself: asks the connected wallet to sign a free message, then refreshes the page. */
export function useSignIn() {
  const router = useRouter();
  const { publicKey, signMessage } = useWallet();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    if (!publicKey || busy) return;
    if (!signMessage) {
      setError("This wallet can't sign messages. Try Phantom, Solflare or Backpack.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/auth/challenge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet: publicKey.toBase58() }),
      });
      const challenge = (await res.json()) as { message?: string; token?: string; error?: string };
      if (!res.ok || !challenge.message || !challenge.token) throw new Error(challenge.error || 'Could not start signing in.');
      const signature = await signMessage(new TextEncoder().encode(challenge.message));
      const verify = await fetch(`${BASE_PATH}/api/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: challenge.token, signature: toBase64(signature) }),
      });
      const json = (await verify.json()) as { error?: string };
      if (!verify.ok) throw new Error(json.error || 'Could not sign in.');
      router.refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      if (/reject|denied|cancel|declin/i.test(message)) setError('Signing was cancelled.');
      // Wallets report their own failures in raw terms like "Internal JSON-RPC error".
      else if (/json-?rpc|internal error|unexpected error|-32603/i.test(message))
        setError("Your wallet couldn't sign the message. Try again, or sign in with another wallet.");
      else setError(message || 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  return { signIn, busy, error, connected: !!publicKey };
}

export default function SignIn() {
  const { signIn, busy, error, connected } = useSignIn();

  return (
    <section className="card signin">
      <h2 className="card-title">Sign in with your wallet</h2>
      <p className="signin-lede">
        Your invoices are kept under the wallet you get paid to. Signing a message proves it&apos;s yours. It&apos;s
        free and sends no transaction.
      </p>
      <ol className="signin-steps">
        <li className={connected ? 'done' : undefined}>
          <span className="step-num">1</span>
          <div>
            <p className="t">Connect your wallet</p>
            <p className="d">The one that receives your payments.</p>
          </div>
          <WalletButton />
        </li>
        <li>
          <span className="step-num">2</span>
          <div>
            <p className="t">Sign a message</p>
            <p className="d">Your wallet shows the exact text first.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={signIn} disabled={!connected || busy}>
            {busy ? 'Confirm in wallet' : 'Sign in'}
          </button>
        </li>
      </ol>
      {error && <p className="notice">{error}</p>}
    </section>
  );
}
