'use client';

import { QRCodeSVG } from 'qrcode.react';
import { ArrowIcon } from './icons';
import type { PublicQuote } from '@/lib/types';

export interface WalletPayState {
  busy: boolean;
  error: string | null;
  signature: string | null;
}

/**
 * Three ways to pay one locked quote, all backed by the same server-built transaction.
 * Phones get "open in wallet app" first; desktops get the connected wallet and a QR code.
 */
export default function PaymentQR({
  quote,
  walletConnected,
  wallet,
  onPayWithWallet,
}: {
  quote: PublicQuote;
  walletConnected: boolean;
  wallet: WalletPayState;
  onPayWithWallet: () => void;
}) {
  const walletLabel = wallet.busy
    ? 'Confirm in your wallet'
    : walletConnected
      ? 'Pay with connected wallet'
      : 'Connect wallet to pay';

  return (
    <div className="actions">
      <a href={quote.payLink} className="btn btn-primary btn-lg btn-block mobile-only">
        Open in wallet app
        <ArrowIcon />
      </a>
      <button
        type="button"
        onClick={onPayWithWallet}
        disabled={wallet.busy}
        className="btn btn-ghost btn-lg btn-block mobile-only"
      >
        {walletLabel}
      </button>
      <button
        type="button"
        onClick={onPayWithWallet}
        disabled={wallet.busy}
        className="btn btn-primary btn-lg btn-block desktop-only"
      >
        {walletLabel}
        <ArrowIcon />
      </button>

      <div className="qr desktop-only">
        <div className="qr-code">
          <QRCodeSVG value={quote.payLink} size={112} level="M" marginSize={0} fgColor="currentColor" bgColor="transparent" />
        </div>
        <div>
          <p className="t">Or scan with your phone</p>
          <p className="d">Phantom, Solflare or any Solana Pay wallet. The code works while the price is held.</p>
        </div>
      </div>

      {wallet.signature && (
        <p className="status-line">
          <span className="spinner" />
          Payment sent. Waiting for Solana to confirm it.
        </p>
      )}
      {wallet.error && <p className="notice">{wallet.error}</p>}
    </div>
  );
}
