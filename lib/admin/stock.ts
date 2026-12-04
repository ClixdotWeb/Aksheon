import "server-only";
import { db } from "@/lib/db";
import { getSetting } from "./log";

// Stock, the same way everywhere: a made-to-order piece is never sold out (it is made when ordered);
// a ready piece is sold out when all its sizes are at 0, and low when it has the threshold or fewer.

export type StockState = "MADE_TO_ORDER" | "SOLD_OUT" | "LOW" | "IN_STOCK";
export const STOCK_STATE = {
  MADE_TO_ORDER: { label: "Made to order", tone: "neutral" },
  SOLD_OUT: { label: "Sold out", tone: "bad" },
  LOW: { label: "Low stock", tone: "gold" },
  IN_STOCK: { label: "In stock", tone: "good" },
} as const;

export async function lowStockThreshold() {
  return (await getSetting("inventory", { lowStockThreshold: 3 })).lowStockThreshold;
}

export function stockState(madeToOrder: boolean, total: number, threshold: number): StockState {
  if (madeToOrder) return "MADE_TO_ORDER";
  if (total <= 0) return "SOLD_OUT";
  if (total <= threshold) return "LOW";
  return "IN_STOCK";
}

/** Ids of ready-to-ship products by stock state (for filters and counts). */
export async function productsByStock() {
  const threshold = await lowStockThreshold();
  const rows = await db.product.findMany({ where: { status: { not: "ARCHIVED" } }, select: { id: true, madeToOrder: true, variants: { select: { stock: true } } } });
  const by: Record<StockState, string[]> = { MADE_TO_ORDER: [], SOLD_OUT: [], LOW: [], IN_STOCK: [] };
  for (const r of rows) by[stockState(r.madeToOrder, r.variants.reduce((s, v) => s + v.stock, 0), threshold)].push(r.id);
  return { by, threshold, total: rows.length };
}
