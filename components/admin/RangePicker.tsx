"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DEFAULT_TIME_ZONE } from "@/lib/format";

const iso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIME_ZONE }).format(d);
const back = (days: number) => iso(new Date(Date.now() - days * 86_400_000));

/** The period of the reports: quick choices, or any two dates; and how the chart groups it. */
export function RangePicker({ from, to, group }: { from: string; to: string; group: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const go = (change: Record<string, string>) => {
    const q = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(change)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    router.replace(`${path}?${q}`, { scroll: false });
  };
  const today = iso(new Date());
  const presets: [string, string, string][] = [
    ["7 days", back(6), today],
    ["30 days", back(29), today],
    ["90 days", back(89), today],
    ["This month", `${today.slice(0, 7)}-01`, today],
    ["This year", `${today.slice(0, 4)}-01-01`, today],
  ];
  const control = "min-h-10 rounded-full border border-world-text/15 bg-house-white/60 px-3 text-[0.86rem] text-world-text outline-none focus:border-world-text";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded-full border border-world-text/12 p-1">
        {presets.map(([label, f, t]) => {
          const on = f === from && t === to;
          return (
            <button key={label} type="button" onClick={() => go({ from: f, to: t, group: "" })} aria-pressed={on} className={`min-h-8 rounded-full px-3.5 text-[0.82rem] transition-colors ${on ? "bg-world-text text-world-bg" : "text-world-muted hover:text-world-text"}`}>
              {label}
            </button>
          );
        })}
      </div>
      <label>
        <span className="sr-only">From</span>
        <input type="date" value={from} max={to} onChange={(e) => e.target.value && go({ from: e.target.value })} className={control} />
      </label>
      <span className="text-world-muted">–</span>
      <label>
        <span className="sr-only">To</span>
        <input type="date" value={to} min={from} max={today} onChange={(e) => e.target.value && go({ to: e.target.value })} className={control} />
      </label>
      <label className="ml-auto">
        <span className="sr-only">Group by</span>
        <select value={group} onChange={(e) => go({ group: e.target.value })} className={control}>
          <option value="day">By day</option>
          <option value="week">By week</option>
          <option value="month">By month</option>
        </select>
      </label>
    </div>
  );
}
