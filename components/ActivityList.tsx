import { ExternalIcon } from './icons';
import type { ActivityEvent } from '@/lib/types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "10 Dec, 14:32" in UTC; the year only when it isn't this year. */
function when(iso: string, now: Date): string {
  const d = new Date(iso);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const year = d.getUTCFullYear() === now.getUTCFullYear() ? '' : ` ${d.getUTCFullYear()}`;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${year}, ${hh}:${mm}`;
}

/** An invoice's events as a short timeline, oldest first. Times are UTC. */
export default function ActivityList({ events, now = new Date() }: { events: ActivityEvent[]; now?: Date }) {
  return (
    <ol className="timeline">
      {events.map((e, i) => (
        <li key={i} className={`tl tl-${e.kind}`}>
          <span className="tl-dot" aria-hidden="true" />
          <span className="tl-text">
            {e.text}
            {e.href && (
              <a className="tl-link" href={e.href} target="_blank" rel="noreferrer" aria-label="View the payment on Solscan">
                <ExternalIcon size={14} />
              </a>
            )}
          </span>
          {e.at && <time className="tl-time" dateTime={e.at}>{when(e.at, now)}</time>}
        </li>
      ))}
    </ol>
  );
}
