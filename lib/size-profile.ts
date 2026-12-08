"use client";

import { useSyncExternalStore } from "react";
import { SIZE_ENGINE, type Sex } from "@/lib/size-engine";
import type { FitAnswers, Hips, Shoulders, Stomach } from "@/lib/fit-map/fit";

/**
 * What a shopper told the size finder, kept in this browser only, so every product page after can
 * say "Your size: L" and apply it in one tap. TODO: keep it with the account once accounts are connected.
 */
export type SizeProfile = FitAnswers & { units: { height: "cm" | "ftin"; weight: "kg" | "lb" } };

const KEY = "aksheon-size-profile";
const EVENT = "aksheon-size-profile";
const pick = <T extends string>(v: unknown, all: readonly T[], fallback: T): T => (all.includes(v as T) ? (v as T) : fallback);

/** Profiles kept before the picture questions said "shape: curvy" and "fit: tight"; they read as the nearest answers. */
const FROM_SHAPE: Record<string, Partial<FitAnswers>> = {
  slim: { stomach: "flat", hips: "straight" },
  curvy: { hips: "curvy" },
  full: { stomach: "rounded" },
  athletic: { shoulders: "broad", stomach: "flat" },
  broad: { shoulders: "broad", stomach: "rounded" },
};
const FROM_FIT: Record<string, FitAnswers["fit"]> = { tight: "snug", loose: "relaxed" };

function read(raw: string | null): SizeProfile | null {
  try {
    const p = JSON.parse(raw ?? "null") as (Partial<SizeProfile> & { shape?: string; fit?: string }) | null;
    const { height, weight } = SIZE_ENGINE;
    if (!p || !(p.heightCm! >= height.min && p.heightCm! <= height.max) || !(p.weightKg! >= weight.min && p.weightKg! <= weight.max) || !(["women", "men"] as Sex[]).includes(p.sex!)) return null;
    const old = FROM_SHAPE[p.shape ?? ""] ?? {};
    return {
      heightCm: p.heightCm!,
      weightKg: p.weightKg!,
      sex: p.sex!,
      shoulders: pick<Shoulders>(p.shoulders ?? old.shoulders, ["narrow", "average", "broad"], "average"),
      stomach: pick<Stomach>(p.stomach ?? old.stomach, ["flat", "average", "rounded"], "average"),
      hips: pick<Hips>(p.hips ?? old.hips, ["straight", "average", "curvy"], "average"),
      fit: pick(FROM_FIT[p.fit ?? ""] ?? p.fit, ["snug", "regular", "relaxed"] as const, "regular"),
      units: { height: p.units?.height === "ftin" ? "ftin" : "cm", weight: p.units?.weight === "lb" ? "lb" : "kg" },
    };
  } catch {
    return null;
  }
}

let cache: { raw: string | null; value: SizeProfile | null } = { raw: null, value: null };
function snapshot() {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw !== cache.raw) cache = { raw, value: read(raw) };
  return cache.value;
}
function subscribe(on: () => void) {
  window.addEventListener(EVENT, on);
  window.addEventListener("storage", on);
  return () => {
    window.removeEventListener(EVENT, on);
    window.removeEventListener("storage", on);
  };
}

export const useSizeProfile = () => useSyncExternalStore(subscribe, snapshot, () => null);

export function saveSizeProfile(p: SizeProfile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
