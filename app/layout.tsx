import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Solana Invoice — Get paid in crypto, simply",
  description:
    "Create a crypto invoice, share a link, and get paid in any Solana token. Non-custodial, with live rates and safety checks powered by CoinGecko.",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <div className="min-h-dvh flex flex-col">
          <header className="px-4 py-4 sm:px-6">
            <div className="mx-auto max-w-3xl flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2.5 group">
                <div className="w-9 h-9 rounded-xl bg-brand flex items-center justify-center shadow-sm">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="text-white"
                    aria-hidden="true"
                  >
                    <path
                      d="M7 3h7l5 5v13H7V3z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    />
                    <path d="M14 3v5h5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                    <path
                      d="M9.5 14.5h5M9.5 17.5h3"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <span className="font-semibold text-[17px] tracking-tight text-ink">
                  Solana Invoice
                </span>
              </Link>
              <Link
                href="/create"
                className="text-sm font-medium text-brand hover:text-brand-dark transition-colors"
              >
                Create invoice
              </Link>
            </div>
          </header>

          <main className="flex-1 px-4 pb-10 sm:px-6">{children}</main>

          <footer className="px-4 py-6 sm:px-6 border-t border-line/70">
            <div className="mx-auto max-w-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-muted">
              <p>
                Non-custodial invoicing on Solana. Payments go directly to your wallet.
              </p>
              <p>
                Data by{" "}
                <a
                  href="https://www.coingecko.com/en/api"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-ink/70 hover:text-brand underline decoration-line underline-offset-2"
                >
                  CoinGecko API
                </a>
              </p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
