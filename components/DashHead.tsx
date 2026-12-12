'use client';

import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { LogoutIcon, WalletIcon } from './icons';
import { shortAddress } from '@/lib/format';
import { BASE_PATH } from '@/lib/config';

/** The dashboard's title, the signed-in wallet and sign-out, with each tab's own actions on the right. */
export default function DashHead({ wallet, title, actions }: { wallet: string; title: string; actions?: ReactNode }) {
  const router = useRouter();

  async function signOut() {
    await fetch(`${BASE_PATH}/api/auth/signout`, { method: 'POST' }).catch(() => undefined);
    router.refresh();
  }

  return (
    <header className="wrap page-head dash-head">
      <div>
        <p className="eyebrow">Dashboard</p>
        <h1 className="page-title">{title}</h1>
        <div className="dash-who">
          <span className="wallet-chip" title={wallet}>
            <WalletIcon size={16} />
            <span className="code">{shortAddress(wallet)}</span>
          </span>
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Sign out" data-tip="Sign out" onClick={signOut}>
            <LogoutIcon />
          </button>
        </div>
      </div>
      {actions && <div className="dash-actions">{actions}</div>}
    </header>
  );
}
