import Link from 'next/link';
import Logo from './Logo';

export default function SiteFooter() {
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo />
            <p className="footer-tag">
              Invoices in your own currency, paid in any Solana token. The value is locked the moment you create one.
            </p>
          </div>

          <div className="footer-col">
            <h5>Product</h5>
            <Link href="/create">Create invoice</Link>
            <Link href="/rates">Rates and converter</Link>
            <Link href="/#how-it-works">How it works</Link>
          </div>

          <div className="footer-col">
            <h5>Data</h5>
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              CoinGecko API
            </a>
            <a href="https://jup.ag" target="_blank" rel="noreferrer">
              Jupiter
            </a>
            <a href="https://solana.com" target="_blank" rel="noreferrer">
              Solana
            </a>
          </div>

          <div className="footer-col">
            <h5>Method</h5>
            <span>Invoice value fixed at creation</span>
            <span>Token amount held for 5 minutes</span>
            <span>Payments checked on-chain</span>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Tender. Data by{' '}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
              CoinGecko API
            </a>
            .
          </span>
          <span>Payments settle on Solana mainnet and can&apos;t be reversed.</span>
        </div>
      </div>
    </footer>
  );
}
