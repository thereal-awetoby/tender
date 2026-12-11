import { VERDICT_STATUS } from './TokenSafetyBadge';
import { formatCompactUsd, formatPercent } from '@/lib/format';
import type { LiquidityReport } from '@/lib/types';

/** Stays on screen for as long as the token is selected. There is no way to dismiss it. */
export default function LiquidityWarning({ report }: { report: LiquidityReport }) {
  const red = report.level === 'red';
  const showStats = report.routeFound && (report.reserveUsd != null || report.impactPct != null);

  return (
    <section className={`check${red ? ' risk' : ''}`} role={red ? 'alert' : undefined} aria-label="Liquidity">
      <div className="check-head">
        <div>
          <p className="check-title">Liquidity</p>
          <p className="check-src">Jupiter route, CoinGecko pools</p>
        </div>
        <span className={VERDICT_STATUS[report.level]}>{report.title}</span>
      </div>

      <p className="check-summary">{report.detail}</p>

      {showStats && (
        <dl className="kv">
          <div>
            <dt>Pools</dt>
            <dd className="mono">{report.reserveUsd != null ? formatCompactUsd(report.reserveUsd) : 'n/a'}</dd>
          </div>
          <div>
            <dt>24h volume</dt>
            <dd className="mono">{report.volume24hUsd != null ? formatCompactUsd(report.volume24hUsd) : 'n/a'}</dd>
          </div>
          <div>
            <dt>Price impact</dt>
            <dd className="mono">{report.impactPct != null ? formatPercent(report.impactPct) : 'n/a'}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
