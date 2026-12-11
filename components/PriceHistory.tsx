'use client';

import LineChart from './LineChart';
import { formatChange, formatPrice } from '@/lib/format';
import { rateStats, type RatePoint } from '@/lib/rates';

/** A token's daily closing price over the last 30 days, in US dollars. */
export default function PriceHistory({ points, symbol }: { points: RatePoint[]; symbol: string }) {
  const stats = rateStats(points);
  const fmt = (v: number) => formatPrice(String(v)) || '$0';
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Price</h2>
        {stats && points.length >= 2 && <span className="count">{formatChange(stats.changePct)} in 30 days</span>}
      </div>
      <LineChart points={points} label={`${symbol} price in US dollars, last 30 days`} format={fmt} />
    </section>
  );
}
