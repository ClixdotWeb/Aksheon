"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CheckIcon, AlertIcon, CloseIcon } from "./icons";

// Toasts: a line at the foot of the screen when something is saved, or could not be. Any client
// component calls toast(); the Toaster in the admin layout shows them, four seconds each.

type Toast = { id: number; ok: boolean; message: string };
let toasts: Toast[] = [];
let next = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(message: string, ok = true) {
  const t = { id: next++, ok, message };
  toasts = [...toasts.slice(-3), t];
  emit();
  setTimeout(() => dismiss(t.id), ok ? 4000 : 6500);
}
function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const EMPTY: Toast[] = [];

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => toasts, () => EMPTY);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[80] flex flex-col items-center gap-2 px-4">
      {list.map((t) => (
        <div
          key={t.id}
          role={t.ok ? "status" : "alert"}
          className="pointer-events-auto flex min-h-12 w-full max-w-md items-center gap-3 rounded-xl border border-house-champagne/10 bg-house-ink py-2 pl-3.5 pr-2 text-[0.9rem] text-house-champagne shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] [animation:admin-toast-in_320ms_cubic-bezier(0.22,1,0.36,1)]"
        >
          <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${t.ok ? "bg-house-gold text-house-black" : "bg-house-oxblood text-house-ivory"}`}>
            {t.ok ? <CheckIcon className="text-[0.85rem]" /> : <AlertIcon className="text-[0.8rem]" />}
          </span>
          <span className="min-w-0 flex-1">{t.message}</span>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="flex size-8 shrink-0 items-center justify-center rounded-full text-house-champagne/70 hover:text-house-champagne">
            <CloseIcon />
          </button>
        </div>
      ))}
    </div>
  );
}

/** A toast from the address (?toast=…), for pages reached after a save elsewhere. */
export function ToastFromUrl({ message }: { message?: string }) {
  useEffect(() => {
    if (!message) return;
    toast(message);
    const url = new URL(window.location.href);
    url.searchParams.delete("toast");
    window.history.replaceState(null, "", url);
  }, [message]);
  return null;
}
