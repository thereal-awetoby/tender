'use client';

import { useState } from 'react';
import LineChart from './LineChart';
import { FIAT_NAMES, type FiatCurrency } from '@/lib/config';
import { formatAxisMoney, formatChange, formatRateValue } from '@/lib/format';
import { rateStats, type RatePoint } from '@/lib/rates';

/** What one US dollar (as USDC) has been worth in each currency over the last 30 days. */
export default function RateHistory({
  series,
  initial,
}: {
  series: { currency: FiatCurrency; points: RatePoint[] }[];
  initial?: FiatCurrency;
}) {
  const usable = series.filter((s) => s.points.length >= 2);
  const [currency, setCurrency] = useState<FiatCurrency | null>(
    usable.find((s) => s.currency === initial)?.currency ?? usable[0]?.currency ?? null,
  );
  const current = usable.find((s) => s.currency === currency);

  if (!current) {
    return (
      <section className="card rate-card">
        <div className="card-head">
          <h2 className="card-title">Dollar rate</h2>
        </div>
        <p className="hint-line">Rate history is unavailable right now.</p>
      </section>
    );
  }

  const stats = rateStats(current.points)!;
  const fmt = (v: number) => formatRateValue(String(v), current.currency);

  return (
    <section className="card rate-card">
      <div className="card-head">
        <h2 className="card-title">Dollar rate</h2>
        {usable.length > 1 && (
          <div className="seg seg-sm" role="group" aria-label="Currency">
            {usable.map((s) => (
              <button
                key={s.currency}
                type="button"
                className={s.currency === current.currency ? 'on' : undefined}
                aria-pressed={s.currency === current.currency}
                onClick={() => setCurrency(s.currency)}
              >
                {s.currency}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="rate-now">
        <span className="rate-k">1 USDC</span>
        <span className="amount amount-md">{fmt(stats.last)}</span>
        <span className="rate-chg">{formatChange(stats.changePct)} in 30 days</span>
      </div>

      <LineChart
        points={current.points}
        label={`Price of 1 USDC in ${FIAT_NAMES[current.currency]}, last 30 days`}
        format={fmt}
        axisFormat={(v, step) => formatAxisMoney(v, current.currency, step)}
      />

      <dl className="kv rate-range">
        <div>
          <dt>30-day low</dt>
          <dd className="mono">{fmt(stats.min)}</dd>
        </div>
        <div>
          <dt>30-day high</dt>
          <dd className="mono">{fmt(stats.max)}</dd>
        </div>
      </dl>
      <p className="hint-line">CoinGecko market price. Banks and off-ramps quote their own rate.</p>
    </section>
  );
}
