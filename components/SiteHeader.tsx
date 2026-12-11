import Link from 'next/link';
import Logo from './Logo';

export default function SiteHeader() {
  return (
    <header className="header">
      <div className="wrap header-inner">
        <Link href="/" aria-label="Tender home">
          <Logo />
        </Link>
        <nav className="nav" aria-label="Main">
          <Link href="/rates">Rates</Link>
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/create" className="btn btn-primary btn-sm">
            <span className="nav-cta-long">Create invoice</span>
            <span className="nav-cta-short">Create</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
