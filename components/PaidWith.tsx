import Link from 'next/link';
import TokenAvatar from './TokenAvatar';
import { formatUsdMicros } from '@/lib/format';
import type { PaidStats } from '@/lib/types';

/** Live numbers from every payment made through Tender, and the tokens people paid with. */
export default function PaidWith({ stats }: { stats: PaidStats }) {
  const n = stats.tokens.length;
  return (
    <section className="section">
      <div className="wrap">
        <div className="section-head reveal">
          <p className="eyebrow">Live on Tender</p>
          <h2 className="section-title">{n === 1 ? 'Paid in one token so far.' : `Paid in ${n} different tokens.`}</h2>
          <p className="section-lede">
            Every invoice paid through Tender so far. Open a token for its chart, pools and safety checks.
          </p>
        </div>
        <div className="stats stats-3 paid-stats reveal">
          <div className="stat">
            <div className="k">Invoices paid</div>
            <div className="v">{new Intl.NumberFormat('en-US').format(stats.invoices)}</div>
          </div>
          <div className="stat">
            <div className="k">Paid, in US dollars</div>
            <div className="v">{formatUsdMicros(stats.usdMicros)}</div>
          </div>
          <div className="stat">
            <div className="k">Tokens used</div>
            <div className="v">{n}</div>
          </div>
        </div>
        {n > 0 && (
          <ul className="paid-tokens reveal">
            {stats.tokens.map((t) => (
              <li key={t.mint}>
                <Link href={`/tokens/${t.mint}`} className="paid-token">
                  <TokenAvatar symbol={t.symbol} image={t.image} />
                  <span className="sym">{t.symbol}</span>
                  <span className="paid-count">
                    {t.count} {t.count === 1 ? 'payment' : 'payments'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
