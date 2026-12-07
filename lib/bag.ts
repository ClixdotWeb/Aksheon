"use client";

import { useSyncExternalStore } from "react";
import { isMeasures, type Measures } from "@/lib/measures";
import { isPicked, unitPrice, type Picked } from "@/lib/personalise";
import type { Product } from "@/lib/types";

/**
 * The bag and the wishlist, kept in the visitor's browser until the commerce platform is chosen
 * (TODO: cart service, CLAUDE.md §8). Only what was chosen is stored — never a price: names and
 * prices are looked up, and the server must confirm them when an order is placed (§11.6).
 */
export type BagLine = {
  slug: string;
  size: string;
  qty: number;
  /** A custom size: the measures as they were when the piece was chosen. */
  measures?: Measures;
  /** Customisation chosen (sleeve, neckline, monogram …): option id → choice. */
  options?: Picked;
};

/** Two lines are the same piece only if their measures are too. */
export const lineKey = (l: BagLine) =>
  `${l.slug}|${l.size}|${l.measures ? JSON.stringify([l.measures.by, l.measures.fit, l.measures.cm, l.measures.fitting]) : ""}|${l.options ? JSON.stringify(Object.entries(l.options).sort()) : ""}`;

export const CUSTOM_SIZE = "Custom size";
export const MAX_QTY = 10;

// The catalogue the bag looks pieces up in: given by the server on every page (CatalogueSync in the
// root layout, from the house database), so a piece added or repriced in the admin is known here too.
let catalogue = new Map<string, Product>();
let catalogueList: Product[] = [];
export const findProduct = (slug: string) => catalogue.get(slug);
/** Every piece the shop shows, in its order (the search). */
export const allProducts = () => catalogueList;
export function registerCatalogue(list: Product[]) {
  if (list === catalogueList) return;
  catalogueList = list;
  catalogue = new Map(list.map((p) => [p.slug, p]));
  // A bag read before the catalogue arrived is read again against it.
  if (loaded) {
    read();
    queueMicrotask(() => listeners.forEach((l) => l()));
  }
}

type State = { bag: BagLine[]; wishlist: string[]; measures: Measures | null; open: boolean };
const EMPTY: State = { bag: [], wishlist: [], measures: null, open: false };
const KEY = "aksheon-bag";

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

const isLine = (l: unknown): l is BagLine => {
  const b = l as BagLine;
  return !!b && typeof b.slug === "string" && typeof b.size === "string" && Number.isInteger(b.qty) && b.qty > 0 && b.qty <= MAX_QTY && catalogue.has(b.slug) && (b.measures === undefined || isMeasures(b.measures)) && (b.options === undefined || isPicked(b.options));
};

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    const bag = Array.isArray(saved.bag) ? saved.bag.filter(isLine) : [];
    const wishlist = Array.isArray(saved.wishlist) ? saved.wishlist.filter((s: unknown): s is string => typeof s === "string" && catalogue.has(s)) : [];
    state = { ...state, bag, wishlist, measures: isMeasures(saved.measures) ? saved.measures : null };
  } catch {
    // Private browsing or a damaged entry: start empty.
  }
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.bag || next.wishlist || next.measures) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ bag: state.bag, wishlist: state.wishlist, measures: state.measures }));
    } catch {
      // Storage unavailable: the bag lasts for this visit.
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  if (!loaded) {
    loaded = true;
    read();
    // Another tab changed the bag.
    window.addEventListener("storage", (e) => {
      if (e.key !== KEY) return;
      read();
      listeners.forEach((l) => l());
    });
    queueMicrotask(() => listeners.forEach((l) => l()));
  }
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useBag() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY,
  );
}

export const openBag = () => set({ open: true });
export const closeBag = () => set({ open: false });

export function addToBag(line: BagLine) {
  const same = state.bag.find((l) => lineKey(l) === lineKey(line));
  const bag = same
    ? state.bag.map((l) => (l === same ? { ...l, qty: Math.min(MAX_QTY, l.qty + line.qty) } : l))
    : [...state.bag, line];
  set({ bag, open: true });
}

/** A quantity of 0 takes the piece out. */
export function setQty(line: BagLine, qty: number) {
  set({
    bag: state.bag.flatMap((l) => (lineKey(l) === lineKey(line) ? (qty < 1 ? [] : [{ ...l, qty: Math.min(MAX_QTY, qty) }]) : [l])),
  });
}

/** Empties the bag (once its order is placed). */
export const clearBag = () => set({ bag: [] });

/** Kept for the next piece; pieces already in the bag keep the measures they were added with. */
export const saveMeasures = (measures: Measures) => set({ measures });

export const toggleWish = (slug: string) =>
  set({ wishlist: state.wishlist.includes(slug) ? state.wishlist.filter((s) => s !== slug) : [...state.wishlist, slug] });

/** null while any piece has no price yet: there is no total to show, and nothing to order. */
export const totalOf = (lines: BagLine[]) =>
  lines.reduce<number | null>((sum, l) => {
    const price = linePrice(l);
    return sum === null || price === null ? null : sum + price * l.qty;
  }, 0);
/** One piece's price with its size and choices (the server works it out again). */
export const linePrice = (l: BagLine) => {
  const p = findProduct(l.slug);
  return p ? unitPrice(p, l.size, l.options) : null;
};
export const countOf = (lines: BagLine[]) => lines.reduce((n, l) => n + l.qty, 0);
