"use client";

import Link from "next/link";
import { Media } from "@/components/ui/Media";
import { HeartIcon } from "@/components/ui/Icons";
import { findProduct, linePrice, MAX_QTY, toggleWish, useBag, type BagLine } from "@/lib/bag";
import { describePicked } from "@/lib/personalise";
import { formatINR } from "@/lib/format";
import { writeMeasures } from "@/lib/measures";

/** − 1 + */
export function QtyStepper({ qty, onChange, label, min = 1 }: { qty: number; onChange: (qty: number) => void; label: string; min?: number }) {
  const button = "flex size-11 items-center justify-center text-lg transition-opacity disabled:opacity-30";
  return (
    <div className="inline-flex items-center border border-current/25" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" className={button} aria-label="One fewer" disabled={qty <= min} onClick={() => onChange(qty - 1)}>
        −
      </button>
      <span className="w-8 text-center text-[0.95rem] tabular-nums" aria-live="polite">
        {qty}
      </span>
      <button type="button" className={button} aria-label="One more" disabled={qty >= MAX_QTY} onClick={() => onChange(qty + 1)}>
        +
      </button>
    </div>
  );
}

/** One piece in the bag or the order: its picture, what was chosen, how many, and the price. */
export function BagItem({ line, onQty, onRemove, onNavigate }: { line: BagLine; onQty?: (qty: number) => void; onRemove?: () => void; onNavigate?: () => void }) {
  const product = findProduct(line.slug);
  if (!product) return null;
  const unit = linePrice(line);
  const photo = product.images.sizes?.[line.size] ?? (product.modelStage?.sizes[line.size] ?? product.modelStage?.sizes[product.modelStage.defaultSize])?.[0]?.src; // the front
  return (
    <li className="flex gap-5 border-b border-current/15 py-6">
      <Link href={`/product/${product.slug}`} onClick={onNavigate} className="block w-24 shrink-0" tabIndex={-1} aria-hidden>
        {photo ? (
          <Media label="" src={{ src: photo, alt: "" }} sizes="96px" className="aspect-[3/4]" imgClassName="object-top" />
        ) : (
          <Media label="" src={product.images.front} position="top" sizes="96px" className="aspect-[3/4]" />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={`/product/${product.slug}`} onClick={onNavigate} className="font-display text-[1.3rem] leading-tight">
          {product.name}
        </Link>
        <p className="mt-1.5 text-[0.86rem] opacity-70">
          {/size/i.test(line.size) ? line.size : `Size ${line.size}`}
          {!onQty && line.qty > 1 && ` · ${line.qty}`}
        </p>
        {line.measures && <p className="mt-1 text-[0.8rem] leading-relaxed opacity-70">{writeMeasures(line.measures, product.gender)}</p>}
        {describePicked(product, line.options).map((c) => (
          <p key={c.name} className="mt-0.5 text-[0.8rem] leading-relaxed opacity-70">
            {c.name}: {c.value}
          </p>
        ))}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
          {onQty ? <QtyStepper qty={line.qty} onChange={onQty} label={product.name} /> : <span />}
          <span className="text-[0.95rem] tabular-nums">{formatINR(unit === null ? null : unit * line.qty)}</span>
        </div>
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={`Remove ${product.name}`} className="mt-2 min-h-9 self-start text-[0.8rem] underline underline-offset-4 opacity-70 hover:opacity-100">
            Remove
          </button>
        )}
      </div>
    </li>
  );
}

/** The heart: filled once a piece is saved. */
export function WishButton({ slug, name, className = "", children }: { slug: string; name: string; className?: string; children?: (saved: boolean) => React.ReactNode }) {
  const saved = useBag().wishlist.includes(slug);
  return (
    <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${name} from wishlist` : `Add ${name} to wishlist`} onClick={() => toggleWish(slug)} className={className}>
      {children ? children(saved) : <HeartIcon className={saved ? "fill-current" : ""} />}
    </button>
  );
}
