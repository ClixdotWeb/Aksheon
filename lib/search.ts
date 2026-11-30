import type { Product } from "@/lib/types";

/**
 * Whether a piece answers a search: in any case, and on part of a word ("lux", "linen"). The whole
 * phrase may sit in any one field, or its words may be spread across them ("luxe earth").
 */
export function matches(p: Product, query: string, collection?: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  const fields = [p.name, p.category, p.fabric, p.technique, collection, ...(p.tags ?? [])].filter((t): t is string => Boolean(t)).map((t) => t.toLowerCase());
  return fields.some((t) => t.includes(q)) || q.split(/\s+/).every((word) => fields.some((t) => t.includes(word)));
}
