import Link from 'next/link';
import { FileIcon, UsersIcon, WalletIcon } from './icons';

const TABS = [
  { key: 'invoices', href: '/dashboard', label: 'Invoices', icon: <FileIcon /> },
  { key: 'clients', href: '/dashboard/clients', label: 'Clients', icon: <UsersIcon /> },
  { key: 'wallet', href: '/dashboard/wallet', label: 'Wallet', icon: <WalletIcon /> },
] as const;

export type DashTab = (typeof TABS)[number]['key'];

export default function DashTabs({ current }: { current: DashTab }) {
  return (
    <nav className="wrap dash-tabs" aria-label="Dashboard">
      <div className="tabs">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            className={t.key === current ? 'on' : undefined}
            aria-current={t.key === current ? 'page' : undefined}
          >
            {t.icon}
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
