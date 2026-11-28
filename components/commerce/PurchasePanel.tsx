"use client";

import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/lib/types";
import { HeartIcon, ChatIcon } from "@/components/ui/Icons";

/** Size selection and the three paths every piece offers: bag, made to measure, styling. */
export function PurchasePanel({ product }: { product: Product }) {
  const [size, setSize] = useState<string | null>(product.variants.length === 1 ? product.variants[0].size ?? null : null);
  const [pincode, setPincode] = useState("");

  return (
    <div className="flex flex-col gap-7">
      <fieldset>
        <div className="flex items-center justify-between">
          <legend className="label-caps text-[0.625rem]">Size{size ? ` · ${size}` : ""}</legend>
          <Link href="/legal/shipping-returns" className="text-sm text-world-muted underline-offset-4 hover:underline">
            Size guide
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {product.variants.map((v) => (
            <button
              key={v.id}
              type="button"
              disabled={!v.available}
              aria-pressed={size === v.size}
              onClick={() => setSize(v.size ?? null)}
              className={`min-h-12 min-w-14 border px-3 text-sm transition-colors disabled:opacity-40 ${
                size === v.size ? "border-world-text bg-world-text text-world-bg" : "border-world-border hover:border-world-text"
              }`}
            >
              {v.size}
            </button>
          ))}
        </div>
        {product.customizable && (
          <Link href={`/bespoke?from=${product.slug}`} className="mt-4 inline-block text-sm text-world-accent underline-offset-4 hover:underline">
            Made to measure: crafted to your measurements in the atelier
          </Link>
        )}
      </fieldset>

      <div className="flex flex-col gap-2.5">
        <div className="flex gap-2.5">
          {/* TODO: cart service — prices are always confirmed server-side (CLAUDE.md §11.6). */}
          <button
            type="button"
            disabled={!size}
            className="label-caps min-h-14 flex-1 rounded-full bg-world-text text-world-bg transition-colors hover:bg-world-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            {size ? "Add to bag" : "Select a size"}
          </button>
          <button type="button" aria-label="Add to wishlist" className="flex size-14 items-center justify-center rounded-full border border-world-border text-lg hover:border-world-text">
            <HeartIcon />
          </button>
        </div>
        <Link href="/the-style/consultation" className="label-caps flex min-h-13 items-center justify-center rounded-full border border-world-text transition-colors hover:bg-world-text hover:text-world-bg">
          Book a styling session for this piece
        </Link>
        <Link href="/contact" className="flex min-h-11 items-center justify-center gap-2 text-sm text-world-muted hover:text-world-text">
          <ChatIcon /> Ask the concierge
        </Link>
      </div>

      <form className="flex items-end gap-3 bg-world-surface p-4" onSubmit={(e) => e.preventDefault()}>
        <label className="flex flex-1 flex-col gap-1">
          <span className="label-caps text-[0.625rem] text-world-muted">Delivery estimate</span>
          <input
            inputMode="numeric"
            maxLength={6}
            value={pincode}
            onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))}
            placeholder="Pincode"
            className="min-h-10 border-b border-world-border bg-transparent text-base outline-none placeholder:text-world-muted"
          />
        </label>
        <button type="submit" className="nav-link">Check</button>
      </form>
    </div>
  );
}
