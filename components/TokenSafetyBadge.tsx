import { ExternalIcon } from './icons';
import type { Level, SafetyReport } from '@/lib/types';

export const VERDICT_BADGE: Record<Level, string> = {
  green: 'badge',
  yellow: 'badge badge-strong',
  red: 'badge badge-ink',
};

/**
 * CoinGecko's on-chain checks as plain rows. Rows that need attention carry a short flag
 * and say why; the verdict sits in the corner. No colour does the talking.
 */
export default function TokenSafetyBadge({
  report,
  symbol,
  mint,
}: {
  report: SafetyReport;
  symbol: string;
  /** Adds a link to the token's page (chart, pools, holders), opened in a new tab. */
  mint?: string;
}) {
  return (
    <section className={`check${report.level === 'red' ? ' risk' : ''}`} aria-label={`${symbol} safety`}>
      <div className="check-head">
        <div>
          <p className="check-title">Token safety</p>
          <p className="check-src">CoinGecko on-chain data</p>
        </div>
        <span className={VERDICT_BADGE[report.level]}>{report.title}</span>
      </div>

      <dl className="kv">
        {report.checks.map((c) => {
          const flagged = c.level === 'yellow' || c.level === 'red';
          return (
            <div key={c.id} className={flagged ? 'has-why' : undefined}>
              <dt>{c.label}</dt>
              <dd className="mono">
                {flagged && <span className="flag">{c.level === 'red' ? 'Risk' : 'Check'}</span>}
                {c.value}
              </dd>
              {flagged && c.detail && <dd className="why">{c.detail}</dd>}
            </div>
          );
        })}
      </dl>

      {mint && (
        <a className="check-more" href={`/tokens/${mint}`} target="_blank" rel="noreferrer">
          Chart, pools and holders
          <ExternalIcon size={15} />
        </a>
      )}

      {!report.dataAvailable && (
        <p className="note">
          CoinGecko has no safety data for this token, so the authority rows come from its on-chain settings.
        </p>
      )}
    </section>
  );
}
