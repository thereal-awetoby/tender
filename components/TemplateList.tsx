'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatFiat } from '@/lib/format';
import type { PublicTemplate } from '@/lib/types';

export default function TemplateList({ templates }: { templates: PublicTemplate[] }) {
  const router = useRouter();
  const [removing, setRemoving] = useState<string | null>(null);

  async function remove(id: string) {
    setRemoving(id);
    await fetch(`/api/templates/${id}`, { method: 'DELETE' }).catch(() => undefined);
    router.refresh();
    setRemoving(null);
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Templates</h2>
        {templates.length > 0 && <span className="count">{templates.length}</span>}
      </div>
      {templates.length === 0 ? (
        <p className="note flush">
          Turn on &ldquo;Save as a template&rdquo; when you create an invoice. Templates speed up the next one and show
          as services on your Pay Me page.
        </p>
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
              <div className="row-end">
                <Link href={`/create?template=${t.id}`} className="btn btn-ghost btn-sm">
                  Use
                </Link>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => remove(t.id)}
                  disabled={removing === t.id}
                  aria-label={`Delete template: ${t.description}`}
                >
                  {removing === t.id ? 'Deleting' : 'Delete'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
