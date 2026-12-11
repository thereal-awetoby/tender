'use client';

import { useState } from 'react';
import { axisTicks, monthlyReceived } from '@/lib/accounting';
import { formatUsdMicros } from '@/lib/format';
import { formatUnits } from '@/lib/rate-lock';
import type { HistoryItem } from '@/lib/types';

const plural = (n: number) => `${n} payment${n === 1 ? '' : 's'}`;

/** Axis labels: in full below $10,000, compact above. */
function tickLabel(v: number, top: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: top >= 10_000 ? 'compact' : 'standard',
    maximumFractionDigits: top < 10 ? 2 : 0,
  }).format(v);
}

/** Money received per month over the last six months, in US dollars at each invoice's locked value. */
export default function MonthlyChart({ items, now }: { items: HistoryItem[]; now?: Date }) {
  const [active, setActive] = useState<number | null>(null);
  const months = monthlyReceived(items, 6, now);
  const dollars = months.map((m) => Number(formatUnits(m.micros, 6)));
  const ticks = axisTicks(Math.max(...dollars));
  const top = ticks[ticks.length - 1];
  const last = months.length - 1;
  const empty = dollars.every((d) => d === 0);

  return (
    <section className="card chart-card">
      <div className="card-head">
        <h2 className="card-title">Received by month</h2>
        <span className="count">Last 6 months, USD</span>
      </div>

      {empty ? (
        <p className="hint-line">Nothing was paid in the last six months.</p>
      ) : (
        <div className="chart">
          <div className="chart-axis" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>
                {tickLabel(t, top)}
              </span>
            ))}
          </div>
          <div className="chart-plot" role="group" aria-label="Received by month">
            {ticks.map((t) => (
              <span
                key={t}
                className={t === 0 ? 'chart-grid base' : 'chart-grid'}
                style={{ bottom: `${(t / top) * 100}%` }}
              />
            ))}
            {months.map((m, i) => {
              const pct = (dollars[i] / top) * 100;
              return (
                <div
                  key={m.key}
                  className={`col${i === last ? ' now' : ''}${active === i ? ' on' : ''}`}
                  tabIndex={0}
                  role="img"
                  aria-label={`${m.long}: ${formatUsdMicros(m.micros)}, ${plural(m.count)}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive((a) => (a === i ? null : a))}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive((a) => (a === i ? null : a))}
                >
                  {dollars[i] > 0 && <span className="col-bar" style={{ height: `${pct}%` }} />}
                  {i === last && active !== i && dollars[i] > 0 && (
                    <span className="col-value" style={{ bottom: `${pct}%` }}>
                      {formatUsdMicros(m.micros)}
                    </span>
                  )}
                  {active === i && (
                    <span
                      className={`chart-tip${i === 0 ? ' start' : i === last ? ' end' : ''}`}
                      style={{ bottom: `${pct}%` }}
                    >
                      <strong>{formatUsdMicros(m.micros)}</strong>
                      <span>
                        {m.long} · {plural(m.count)}
                      </span>
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="chart-months" aria-hidden="true">
            {months.map((m, i) => (
              <span key={m.key} className={i === last ? 'now' : undefined}>
                {m.short}
              </span>
            ))}
          </div>
        </div>
      )}

      <table className="sr-only">
        <caption>Received by month, in US dollars</caption>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Received</th>
            <th scope="col">Payments</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.key}>
              <th scope="row">{m.long}</th>
              <td>{formatUsdMicros(m.micros)}</td>
              <td>{m.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
