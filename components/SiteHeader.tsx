import Link from 'next/link';
import { NavAppLink } from './AppLinks';
import Logo from './Logo';
import { APK_URL } from '@/lib/config';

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
          <NavAppLink appAvailable={!!APK_URL} />
          <Link href="/create" className="btn btn-primary btn-sm">
            <span className="nav-cta-long">Create invoice</span>
            <span className="nav-cta-short">Create</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
