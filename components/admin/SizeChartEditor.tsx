"use client";

import { useState } from "react";
import { HOUSE_CHARTS, type Range, type SizeChart, type SizeRow } from "@/lib/size-engine";

type Cell = [string, string];
type Row = { size: string; chest: Cell; waist: Cell; hip: Cell; length: Cell };
const KEYS = ["chest", "waist", "hip", "length"] as const;
const NAMES = { chest: "Chest / bust", waist: "Waist", hip: "Hips", length: "Length" };

const toRow = (r: SizeRow): Row => ({ size: r.size, ...Object.fromEntries(KEYS.map((k) => [k, r[k] ? [String(r[k]![0]), String(r[k]![1])] : ["", ""]])) }) as Row;
const toChart = (on: boolean, rows: Row[]): SizeChart => ({
  enabled: on,
  rows: rows
    .filter((r) => r.size.trim())
    .map((r) => ({
      size: r.size.trim(),
      ...Object.fromEntries(KEYS.flatMap((k) => (r[k][0] && r[k][1] ? [[k, [Number(r[k][0]), Number(r[k][1])] as Range]] : []))),
    })),
});

/**
 * The size finder, for one product: switched on or off, and its own size chart (the body measurements,
 * min to max in cm, each size fits). Left empty, the finder reads the house's chart for the sizes the
 * piece is cut in. Sent with the form as JSON (name).
 */
export function SizeChartEditor({ name, defaultValue, gender, onChange }: { name: string; defaultValue?: SizeChart | null; gender: string; onChange?: () => void }) {
  const [on, setOn] = useState(defaultValue?.enabled !== false);
  const [rows, setRows] = useState<Row[]>(() => (defaultValue?.rows ?? []).map(toRow));
  const touch = (next: Row[], enabled = on) => {
    setRows(next);
    setOn(enabled);
    onChange?.();
  };
  const set = (i: number, k: (typeof KEYS)[number], end: 0 | 1, v: string) => touch(rows.map((r, j) => (j === i ? { ...r, [k]: (end ? [r[k][0], v] : [v, r[k][1]]) as Cell } : r)));
  const house = (sex: "women" | "men") => touch(HOUSE_CHARTS[sex].map(toRow));
  const cell = "h-9 w-full min-w-0 rounded-[8px] border border-world-text/[0.14] bg-house-white px-2 text-center text-[0.84rem] tabular-nums outline-none focus:border-house-gold-deep";

  return (
    <div className="flex flex-col gap-4">
      <input type="hidden" name={name} value={JSON.stringify(toChart(on, rows))} />
      <label className="flex cursor-pointer items-start justify-between gap-4 py-1">
        <span>
          <span className="block text-[0.9rem] font-medium text-world-text">Enable size finder on this product</span>
          <span className="mt-0.5 block text-[0.8rem] text-world-muted">Shows “Find my ideal size” under the sizes: a few questions, a turning figure in this piece, and the size to choose.</span>
        </span>
        <span className="relative mt-0.5 inline-flex shrink-0">
          <input type="checkbox" checked={on} onChange={(e) => touch(rows, e.target.checked)} className="peer sr-only" />
          <span className="h-5 w-9 rounded-full bg-world-text/15 transition-colors duration-200 peer-checked:bg-house-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-house-gold-deep" />
          <span className="absolute left-0.5 top-0.5 size-4 rounded-full bg-house-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-transform duration-200 peer-checked:translate-x-4" />
        </span>
      </label>

      {on && (
        <div className="rounded-[12px] border border-(--admin-line) p-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-[0.9rem] font-medium">Size chart</p>
            <p className="text-[0.78rem] text-world-muted">Body measurements each size fits, in cm (from – to)</p>
          </div>
          {rows.length === 0 ? (
            <p className="rounded-[10px] bg-world-text/[0.03] px-4 py-3 text-[0.84rem] leading-relaxed text-world-muted">
              No chart of its own: the finder uses the house’s {gender === "men" ? "men’s" : "women’s"} chart for the sizes this piece is cut in. Add one when this piece is cut differently.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[40rem] border-separate border-spacing-x-1.5 border-spacing-y-1.5 text-left">
                <thead>
                  <tr className="text-[0.72rem] font-medium uppercase tracking-[0.06em] text-world-muted">
                    <th className="w-20 font-medium">Size</th>
                    {KEYS.map((k) => (
                      <th key={k} className="font-medium">
                        {NAMES[k]}
                        {k === "length" && <span className="normal-case tracking-normal"> (of the piece)</span>}
                      </th>
                    ))}
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <input aria-label={`Size ${i + 1}`} value={r.size} onChange={(e) => touch(rows.map((x, j) => (j === i ? { ...x, size: e.target.value.toUpperCase().slice(0, 12) } : x)))} className={`${cell} font-medium`} placeholder="M" />
                      </td>
                      {KEYS.map((k) => (
                        <td key={k}>
                          <span className="flex items-center gap-1">
                            <input aria-label={`${r.size || "Size"} ${NAMES[k]} from`} inputMode="decimal" value={r[k][0]} onChange={(e) => set(i, k, 0, e.target.value.replace(/[^\d.]/g, ""))} className={cell} />
                            <span aria-hidden className="text-world-muted">–</span>
                            <input aria-label={`${r.size || "Size"} ${NAMES[k]} to`} inputMode="decimal" value={r[k][1]} onChange={(e) => set(i, k, 1, e.target.value.replace(/[^\d.]/g, ""))} className={cell} />
                          </span>
                        </td>
                      ))}
                      <td>
                        <button type="button" aria-label={`Remove ${r.size || "this size"}`} onClick={() => touch(rows.filter((_, j) => j !== i))} className="grid size-8 place-items-center rounded-full text-world-muted hover:bg-house-oxblood/[0.08] hover:text-house-oxblood">
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => touch([...rows, { size: "", chest: ["", ""], waist: ["", ""], hip: ["", ""], length: ["", ""] }])} className="min-h-9 rounded-[10px] border border-(--admin-line) bg-house-white px-3 text-[0.82rem] font-medium hover:border-world-text/30">
              + Add a size
            </button>
            <button type="button" onClick={() => house(gender === "men" ? "men" : "women")} className="min-h-9 rounded-[10px] px-3 text-[0.82rem] font-medium text-house-gold-deep hover:underline">
              Start from the house chart
            </button>
            {rows.length > 0 && (
              <button type="button" onClick={() => touch([])} className="ml-auto min-h-9 rounded-[10px] px-3 text-[0.82rem] text-world-muted hover:text-world-text">
                Use the house chart instead
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
