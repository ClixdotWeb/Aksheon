"use client";

import { useState, useTransition } from "react";
import { STOCK_REASON } from "@/lib/admin/constants";
import type { Action } from "./forms";
import { CheckIcon } from "./icons";
import { toast } from "./toast";

/**
 * A size's stock, edited in place: change the number, say why, save (Enter works too). Every change
 * is recorded in the stock history.
 */
export function StockCell({ variantId, stock, action, low }: { variantId: string; stock: number; action: Action; low: number }) {
  const [value, setValue] = useState(String(stock));
  const [reason, setReason] = useState<keyof typeof STOCK_REASON>("RESTOCK");
  const [saved, setSaved] = useState(stock);
  const [pending, start] = useTransition();
  const changed = value.trim() !== String(saved);
  const n = Number(value);
  const bad = !/^\d+$/.test(value.trim());

  const save = () => {
    if (!changed || bad) return;
    const fd = new FormData();
    fd.set("variantId", variantId);
    fd.set("mode", "set");
    fd.set("amount", value.trim());
    fd.set("reason", reason);
    start(async () => {
      const r = await action(fd);
      toast(r.message, r.ok);
      if (r.ok) setSaved(n);
    });
  };

  return (
    <span className="inline-flex items-center gap-1.5">
      <input
        aria-label="Stock"
        inputMode="numeric"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          setValue(v);
          if (/^\d+$/.test(v.trim())) setReason(Number(v) > saved ? "RESTOCK" : "MANUAL");
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save())}
        aria-invalid={bad}
        className={`h-9 w-16 rounded-lg border bg-house-white/70 px-2 text-right tabular-nums outline-none focus:border-world-text ${bad ? "border-house-oxblood" : saved === 0 ? "border-house-oxblood/40 text-house-oxblood" : saved <= low ? "border-house-gold/60" : "border-world-text/15"}`}
      />
      {changed && !bad && (
        <>
          <select aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value as keyof typeof STOCK_REASON)} className="h-9 rounded-lg border border-world-text/15 bg-transparent px-1.5 text-[0.8rem]">
            {Object.entries(STOCK_REASON)
              .filter(([k]) => k !== "SALE")
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
          <button type="button" onClick={save} disabled={pending} aria-label="Save stock" className="flex size-9 items-center justify-center rounded-[10px] bg-house-ink text-house-ivory hover:bg-world-accent disabled:opacity-50">
            {pending ? <span className="size-3 animate-spin rounded-full border border-current border-t-transparent" /> : <CheckIcon />}
          </button>
        </>
      )}
    </span>
  );
}
