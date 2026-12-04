"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/admin/result";
import { ArrowDownIcon, ArrowUpIcon, DragIcon } from "./icons";
import { toast } from "./toast";

/**
 * Rows that can be put in order: dragged by their handle, or moved with the arrows (for keyboards).
 * Each change is saved at once through `save` with the ids in their new order.
 */
export function SortableList({ items, save, label }: { items: { id: string; node: React.ReactNode }[]; save: (ids: string[]) => Promise<ActionResult>; label: string }) {
  const [order, setOrder] = useState(items.map((i) => i.id));
  const [dragging, setDragging] = useState<string | null>(null);
  const [, start] = useTransition();
  // New items from the server (added or removed) replace the local order.
  const key = items.map((i) => i.id).join();
  const [was, setWas] = useState(key);
  if (was !== key) {
    setWas(key);
    setOrder(items.map((i) => i.id));
  }
  const byId = new Map(items.map((i) => [i.id, i.node]));

  const commit = (next: string[]) => {
    setOrder(next);
    start(async () => {
      const r = await save(next);
      if (!r.ok) toast(r.message, false);
    });
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    commit(next);
  };

  return (
    <ul aria-label={label}>
      {order.map((id, i) => (
        <li
          key={id}
          draggable
          onDragStart={(e) => {
            e.stopPropagation(); // a list inside a row keeps its drags to itself
            setDragging(id);
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(e) => {
            if (!dragging) return; // not this list's drag
            e.preventDefault();
            e.stopPropagation();
            if (!dragging || dragging === id) return;
            const from = order.indexOf(dragging);
            const next = [...order];
            next.splice(from, 1);
            next.splice(i, 0, dragging);
            setOrder(next);
          }}
          onDrop={(e) => {
            if (!dragging) return;
            e.preventDefault();
            e.stopPropagation();
            commit(order);
            setDragging(null);
          }}
          onDragEnd={(e) => {
            e.stopPropagation();
            setDragging(null);
          }}
          className={`flex items-start gap-2 border-b border-world-text/6 last:border-0 ${dragging === id ? "opacity-40" : ""}`}
        >
          <span title="Drag to reorder" className="mt-3 flex size-8 shrink-0 cursor-grab items-center justify-center text-world-muted">
            <DragIcon />
          </span>
          <div className="min-w-0 flex-1">{byId.get(id)}</div>
          <span className="mt-3 flex shrink-0">
            <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Move up" className="flex size-8 items-center justify-center rounded-full text-world-muted hover:text-world-text disabled:opacity-25">
              <ArrowUpIcon className="text-[0.85rem]" />
            </button>
            <button type="button" onClick={() => move(i, i + 1)} disabled={i === order.length - 1} aria-label="Move down" className="flex size-8 items-center justify-center rounded-full text-world-muted hover:text-world-text disabled:opacity-25">
              <ArrowDownIcon className="text-[0.85rem]" />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}
