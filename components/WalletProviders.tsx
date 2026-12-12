'use client';

import { useMemo, type ComponentType, type ReactNode } from 'react';
import {
  ConnectionProvider as ConnectionProviderBase,
  WalletProvider as WalletProviderBase,
} from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import type { Adapter } from '@solana/wallet-adapter-base';

const RPC_FROM_ENV = process.env.NEXT_PUBLIC_RPC_URL?.trim() ?? '';
const RPC_URL = /^https?:\/\//.test(RPC_FROM_ENV) ? RPC_FROM_ENV : 'https://api.mainnet-beta.solana.com';

// npm installs a copy of the React 19 types inside @solana/wallet-adapter-react (react-native, a peer
// of one of its dependencies, asks for them), so its two providers are typed against React 19 and fail
// the JSX check against this app's React 18 types. Same components, typed with the app's React types.
const ConnectionProvider = ConnectionProviderBase as unknown as ComponentType<{
  endpoint: string;
  children: ReactNode;
}>;
const WalletProvider = WalletProviderBase as unknown as ComponentType<{
  wallets: Adapter[];
  autoConnect?: boolean;
  children: ReactNode;
}>;

export default function WalletProviders({ children }: { children: ReactNode }) {
  // Phantom, Solflare, Backpack and other Wallet Standard wallets register themselves.
  const wallets = useMemo<Adapter[]>(() => [], []);

  return (
    <ConnectionProvider endpoint={RPC_URL}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
