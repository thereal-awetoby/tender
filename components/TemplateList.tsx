'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckIcon, CloseIcon, FilePlusIcon, TrashIcon } from './icons';
import { formatFiat } from '@/lib/format';
import type { PublicTemplate } from '@/lib/types';
import { BASE_PATH } from '@/lib/config';

export default function TemplateList({ templates }: { templates: PublicTemplate[] }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  async function remove(id: string) {
    setRemoving(id);
    await fetch(`${BASE_PATH}/api/templates/${id}`, { method: 'DELETE' }).catch(() => undefined);
    router.refresh();
    setRemoving(null);
    setConfirming(null);
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Templates</h2>
        {templates.length > 0 && <span className="count">{templates.length}</span>}
      </div>
      {templates.length === 0 ? (
        <p className="note flush">Save an invoice as a template and it shows here and on your Pay Me page.</p>
      ) : (
        <ul className="rows rows-compact">
          {templates.map((t) => (
            <li key={t.id} className="row">
              <div className="row-main">
                <p className="row-title">{t.description}</p>
                <p className="row-sub mono">
                  {formatFiat(t.fiatAmount, t.currency)}
                  {t.autoConvert ? ' · USDC' : ''}
                </p>
              </div>
              {confirming === t.id ? (
                <div className="row-end">
                  <span className="confirm-text">Delete?</span>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm"
                    onClick={() => remove(t.id)}
                    disabled={removing === t.id}
                    aria-label={`Delete template: ${t.description}`}
                    data-tip="Delete"
                  >
                    {removing === t.id ? <span className="spinner" /> : <CheckIcon />}
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm tip-end"
                    onClick={() => setConfirming(null)}
                    disabled={removing === t.id}
                    aria-label="Keep it"
                    data-tip="Keep"
                  >
                    <CloseIcon />
                  </button>
                </div>
              ) : (
                <div className="row-end">
                  <Link
                    href={`/create?template=${t.id}`}
                    className="icon-btn icon-btn-sm"
                    aria-label={`New invoice from ${t.description}`}
                    data-tip="New invoice"
                  >
                    <FilePlusIcon />
                  </Link>
                  <button
                    type="button"
                    className="icon-btn icon-btn-sm tip-end"
                    onClick={() => setConfirming(t.id)}
                    aria-label={`Delete template: ${t.description}`}
                    data-tip="Delete"
                  >
                    <TrashIcon />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
