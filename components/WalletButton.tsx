'use client';

import dynamic from 'next/dynamic';

// Rendered on the client only: the button's label depends on wallet state the server can't know.
const WalletMultiButton = dynamic(
  () => import('@solana/wallet-adapter-react-ui').then((m) => m.WalletMultiButton),
  { ssr: false },
);

export default function WalletButton() {
  return <WalletMultiButton />;
}
