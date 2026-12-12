import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Inter, Inter_Tight, JetBrains_Mono } from 'next/font/google';
import '@solana/wallet-adapter-react-ui/styles.css';
import './globals.css';
import Backdrop from '@/components/Backdrop';
import { APP_URL, BASE_PATH } from '@/lib/config';
import SiteFooter from '@/components/SiteFooter';
import SiteHeader from '@/components/SiteHeader';
import WalletProviders from '@/components/WalletProviders';

const display = Inter_Tight({ subsets: ['latin'], variable: '--font-display' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: { default: 'Tender — Invoice in your currency, get paid in any token', template: '%s · Tender' },
  twitter: { card: 'summary_large_image' },
  description: 'Invoice in USD, NGN, EUR or GBP and get paid in any Solana token, with the value locked from the start.',
  icons: { icon: `${BASE_PATH}/icon.svg`, apple: `${BASE_PATH}/apple-touch-icon.png` },
  appleWebApp: { capable: true, title: 'Tender', statusBarStyle: 'black' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b0b0a' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${inter.variable} ${mono.variable}`}>
      <body>
        <Backdrop />
        <WalletProviders>
          <SiteHeader />
          <main>{children}</main>
          <SiteFooter />
        </WalletProviders>
      </body>
    </html>
  );
}
