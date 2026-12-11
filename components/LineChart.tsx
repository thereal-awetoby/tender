'use client';

import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { lineTicks, type RatePoint } from '@/lib/rates';

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayLabel = (t: number) => DAY.format(new Date(t));

/**
 * One series over time: a 2px line, round axis values, the latest value labelled, and a
 * crosshair with the exact value on hover, touch or arrow keys. A table carries the same
 * numbers for screen readers.
 */
export default function LineChart({
  points,
  label,
  format,
  axisFormat = format,
}: {
  points: RatePoint[];
  /** What the line shows, e.g. "USDC price in naira, last 30 days". */
  label: string;
  format: (v: number) => string;
  /** Axis labels; `step` is the gap between ticks, for choosing decimals. */
  axisFormat?: (v: number, step: number) => string;
}) {
  const [active, setActive] = useState<number | null>(null);

  if (points.length < 2) {
    return <p className="hint-line">Not enough price history to draw a chart yet.</p>;
  }

  const values = points.map((p) => p.v);
  const ticks = lineTicks(Math.min(...values), Math.max(...values));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const step = ticks[1] - ticks[0];
  const last = points.length - 1;
  const x = (i: number) => (i / last) * 100;
  const y = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(3)} ${(100 - y(p.v)).toFixed(3)}`).join(' ');

  const shown = active ?? last;
  const dates = [0, Math.round(last / 3), Math.round((2 * last) / 3), last];

  function pick(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    const i = Math.round(((e.clientX - box.left) / box.width) * last);
    setActive(Math.max(0, Math.min(last, i)));
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const at = active ?? last;
    const next =
      e.key === 'ArrowLeft' ? at - 1 : e.key === 'ArrowRight' ? at + 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
    if (next == null) return;
    e.preventDefault();
    setActive(Math.max(0, Math.min(last, next)));
  }

  const side = x(shown) < 18 ? ' l' : x(shown) > 82 ? ' r' : '';

  return (
    <div className="chart line-chart">
      <div className="chart-axis" aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={{ bottom: `${y(t)}%` }}>
            {axisFormat(t, step)}
          </span>
        ))}
      </div>

      <div
        className="chart-plot line-plot"
        tabIndex={0}
        role="img"
        aria-label={`${label}. ${dayLabel(points[last].t)}: ${format(points[last].v)}. Use the arrow keys to read each day.`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        {ticks.map((t) => (
          <span key={t} className="chart-grid" style={{ bottom: `${y(t)}%` }} />
        ))}
        <svg className="line-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={path} className="line-path" vectorEffect="non-scaling-stroke" />
        </svg>
        {active != null && <span className="line-cross" style={{ left: `${x(active)}%` }} />}
        <span className="line-dot" style={{ left: `${x(shown)}%`, bottom: `${y(points[shown].v)}%` }} />
        {active == null ? (
          <span className="line-end" style={{ bottom: `${y(points[last].v)}%` }}>
            {format(points[last].v)}
          </span>
        ) : (
          <span
            className={`chart-tip line-tip${side}`}
            style={{ left: `${x(active)}%`, bottom: `${y(points[active].v)}%` }}
          >
            <strong>{format(points[active].v)}</strong>
            <span>{dayLabel(points[active].t)}</span>
          </span>
        )}
      </div>

      <div className="chart-dates" aria-hidden="true">
        {dates.map((i, n) => (
          <span key={n} className={n === 0 ? 'first' : n === dates.length - 1 ? 'last' : undefined} style={{ left: `${x(i)}%` }}>
            {dayLabel(points[i].t)}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Price</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.t}>
              <th scope="row">{dayLabel(p.t)}</th>
              <td>{format(p.v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
