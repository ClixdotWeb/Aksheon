"use client";

import { useEffect, useId, useRef, useState } from "react";

// Charts for the admin, one series each, in the house's deep gold (passes 3:1 on ivory). Two measures
// of different scale (revenue and orders) are two charts side by side, never one chart with two scales.
// Columns are at most 18px, in a gold gradient, rounded 4px at the data end and square at the baseline, on hairline grids;
// hovering (or focusing) a column shows its value. A table of the same numbers is there for screen readers.

export type Point = { label: string; value: number; detail?: string };
// How values read (named, since a function cannot travel from the server to the browser).
export type FormatName = "money" | "moneyShort" | "count" | "orders" | "units" | "percent";
const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const FORMATS: Record<FormatName, (n: number) => string> = {
  money: (n) => `₹ ${inr.format(n)}`,
  moneyShort: (n) => (n >= 1e7 ? `₹ ${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹ ${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹ ${Math.round(n / 1e3)}k` : `₹ ${n}`),
  count: (n) => inr.format(Math.round(n)),
  orders: (n) => `${n} ${n === 1 ? "order" : "orders"}`,
  units: (n) => `${n} sold`,
  percent: (n) => `${(n * 100).toFixed(1)}%`,
};

const niceMax = (n: number) => {
  if (n <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(n)));
  const m = n / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
};

export function ColumnChart({ data, format: formatName, tick: tickName, height = 180, title, empty = "Nothing to show for these days yet." }: { data: Point[]; format: FormatName; tick?: FormatName; height?: number; title: string; empty?: string }) {
  const format = FORMATS[formatName];
  const tick = tickName ? FORMATS[tickName] : undefined;
  const [on, setOn] = useState<number | null>(null);
  const grad = useId().replace(/:/g, "");
  // Drawn at its real width, so its words stay their own size however wide the card is.
  const box = useRef<HTMLElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const H = height;
  const left = 44;
  const bottom = 22;
  const plotW = W - left - 6;
  const plotH = H - bottom - 8;
  const band = plotW / Math.max(1, data.length);
  const barW = Math.min(18, band * 0.56);
  const ticks = [0, 0.5, 1].map((f) => f * max);
  const every = Math.ceil(data.length / Math.max(3, Math.floor(W / 90)));
  const allZero = data.every((d) => d.value === 0);

  return (
    <figure ref={box} className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block h-auto w-full" role="img" aria-label={title} onMouseLeave={() => setOn(null)}>
        <defs>
          <linearGradient id={grad} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--house-gold)" />
            <stop offset="1" stopColor="var(--house-gold-deep)" />
          </linearGradient>
        </defs>
        {ticks.map((t) => {
          const y = 8 + plotH - (t / max) * plotH;
          return (
            <g key={t}>
              {t > 0 && <line x1={left} x2={W - 6} y1={y} y2={y} stroke="var(--world-text)" strokeOpacity={0.08} strokeDasharray="3 4" />}
              <text x={left - 8} y={y + 3.5} textAnchor="end" className="fill-world-muted text-[10px]">
                {(tick ?? format)(t)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (d.value / max) * plotH;
          const x = left + i * band + (band - barW) / 2;
          const y = 8 + plotH - h;
          const r = Math.min(4, h);
          return (
            <g key={i} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} tabIndex={0} aria-label={`${d.label}: ${format(d.value)}`} className="outline-none">
              {/* the hit area: the whole band */}
              <rect x={left + i * band} y={8} width={band} height={plotH} fill="transparent" />
              {h > 0 && <path d={`M${x},${8 + plotH} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${8 + plotH} Z`} fill={`url(#${grad})`} opacity={on === null || on === i ? 1 : 0.35} className="transition-opacity duration-200" />}
              {i % every === 0 && (
                <text x={x + barW / 2} y={H - 6} textAnchor="middle" className="fill-world-muted text-[10px]">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
        <line x1={left} x2={W - 6} y1={8 + plotH} y2={8 + plotH} stroke="var(--world-text)" strokeOpacity={0.14} />
      </svg>
      {allZero && <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-[0.88rem] text-world-muted">{empty}</p>}
      {on !== null && data[on] && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-house-champagne/10 bg-house-ink px-3 py-2 text-[0.78rem] text-house-champagne shadow-[0_12px_30px_-12px_rgba(0,0,0,0.5)]"
          style={{ left: `${((left + on * band + band / 2) / W) * 100}%` }}
        >
          <span className="block text-house-champagne/70">{data[on].label}</span>
          <span className="block font-medium tabular-nums">{format(data[on].value)}</span>
          {data[on].detail && <span className="block text-house-champagne/70">{data[on].detail}</span>}
        </div>
      )}
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}>
              <th scope="row">{d.label}</th>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Horizontal bars with their names and values beside them: shares and rankings. */
export function BarList({ data, format: formatName, empty = "Nothing yet." }: { data: Point[]; format: FormatName; empty?: string }) {
  const format = FORMATS[formatName];
  const max = Math.max(1, ...data.map((d) => d.value));
  if (!data.length || data.every((d) => d.value === 0)) return <p className="py-6 text-center text-[0.88rem] text-world-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3.5">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.88rem]">
            <span className="min-w-0 truncate text-world-text">{d.label}</span>
            <span className="shrink-0 tabular-nums text-world-muted">
              {format(d.value)}
              {d.detail && <span className="ml-2 text-world-muted/80">{d.detail}</span>}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-world-text/[0.06]">
            <div className="h-1.5 rounded-full bg-gradient-to-r from-house-gold-deep to-house-gold" style={{ width: `${Math.max(2, (d.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A share of a whole, as one bar (e.g. "38 of 41 in stock"). */
export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return (
    <div role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <div className="h-2 rounded-full bg-world-text/[0.07]">
        <div className="h-2 rounded-full bg-gradient-to-r from-house-gold-deep to-house-gold transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
