"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/lib/types";
import { tryOnStatus } from "./status";

/** "Try it on", beside "Find my ideal size": shown when the piece offers it and the house has the try-on set up. */
export function TryOnButton({ product, onOpen }: { product: Product; onOpen: () => void }) {
  const [ready, setReady] = useState(false);
  const offered = product.tryOn?.enabled !== false && Boolean(product.images.front || product.variants.some((v) => v.tryOnImage));
  useEffect(() => {
    if (offered) tryOnStatus().then((s) => setReady(s.ready));
  }, [offered]);
  if (!offered || !ready) return null;
  return (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} className="flex min-h-11 items-center justify-center gap-2.5 border border-world-text/35 px-5 text-[0.86rem] tracking-[0.02em] text-world-text transition-colors duration-300 hover:border-world-text">
      <svg aria-hidden viewBox="0 0 24 24" className="size-[1.1rem]" fill="none" stroke="currentColor" strokeWidth="1.4">
        <path d="M9 3.5 5 5.5 2.5 9.5l3 2 1.5-1V20.5h10V10.5l1.5 1 3-2L19 5.5l-4-2c-.4 1.4-1.6 2.3-3 2.3S9.4 4.9 9 3.5Z" />
      </svg>
      Try it on
    </button>
  );
}
