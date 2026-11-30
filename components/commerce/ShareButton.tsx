"use client";

import { useState } from "react";

/** Share a piece: the device's own share sheet, or a copied link. */
export function ShareButton({ name }: { name: string }) {
  const [note, setNote] = useState("");
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: `${name}, Akshéon`, url });
      else {
        await navigator.clipboard.writeText(url);
        setNote("Link copied");
        setTimeout(() => setNote(""), 2200);
      }
    } catch {
      // Closed without sharing.
    }
  };
  return (
    <span className="relative">
      <button type="button" onClick={share} aria-label={`Share ${name}`} className="flex size-11 items-center justify-center text-[1.25rem]">
        <svg viewBox="0 0 18 18" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={1.2} aria-hidden>
          <circle cx="4" cy="9" r="2.2" />
          <circle cx="14" cy="3.5" r="2.2" />
          <circle cx="14" cy="14.5" r="2.2" />
          <path d="m6 8 6-3.4M6 10l6 3.4" />
        </svg>
      </button>
      <span role="status" className="absolute right-0 top-full whitespace-nowrap text-[0.78rem] text-world-muted">
        {note}
      </span>
    </span>
  );
}
