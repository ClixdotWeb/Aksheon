"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import { findOrder, type FoundOrder } from "@/app/(house)/account/actions";
import { Field } from "@/components/house/ContactForm";
import { formatINR } from "@/lib/format";

/** The atelier's stages for a piece made to measure, as the customer reads them (CLAUDE.md §4.5). */
const BESPOKE_STAGES = ["Received", "Design", "Cutting", "Stitching", "Quality check", "Dispatched"];

const solid =
  "label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-world-text bg-world-text px-10 text-world-bg transition-colors duration-500 hover:border-world-accent hover:bg-world-accent disabled:opacity-60 max-sm:w-full";
const legend = "label-caps text-[0.6rem] text-world-muted";

/**
 * Find an order by its number and email (no account needed), then follow it: the order's timeline
 * (CLAUDE.md §7), its pieces, and for pieces made to measure, where each is in the atelier. With
 * focus "bespoke", the pieces made to measure lead. World: house.
 */
export function OrderLookup({ focus = "orders" }: { focus?: "orders" | "bespoke" }) {
  const [order, setOrder] = useState<FoundOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const bespoke = order?.items.filter((i) => i.bespoke) ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setError(null);
          start(async () => {
            const r = await findOrder(data);
            if (r.ok) setOrder(r.data);
            else {
              setOrder(null);
              setError(r.message);
            }
          });
        }}
        className="grid items-end gap-x-8 gap-y-8 sm:grid-cols-[1fr_1.4fr_auto]"
      >
        <Field id="number" label="Order number" type="text" inputMode="numeric" placeholder="#10241" autoComplete="off" />
        <Field id="email" label="Email" type="email" autoComplete="email" />
        <button type="submit" disabled={pending} className={solid}>
          {pending ? "Finding" : focus === "bespoke" ? "Follow my piece" : "Track my order"}
        </button>
      </form>
      <p role="alert" className="mt-6 min-h-6 text-[0.95rem] text-house-gold-deep">
        {error}
      </p>

      {order && (
        <div className="mt-8 motion-safe:animate-rise" aria-live="polite">
          <header className="flex flex-wrap items-baseline justify-between gap-4 border-b border-world-border pb-5">
            <h2 className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-light">Order #{order.number}</h2>
            <p className="text-[0.92rem] text-world-muted">Placed on {order.placed}</p>
          </header>

          {order.cancelled ? (
            <p className="mt-10 font-display text-[1.5rem] font-light italic">This order has been cancelled. Any payment is returned to the way you paid.</p>
          ) : focus === "bespoke" ? (
            bespoke.length ? (
              <ul className="mt-10 flex flex-col gap-12">
                {bespoke.map((i, n) => (
                  <li key={n}>
                    <Piece item={i} />
                    <Stages labels={BESPOKE_STAGES} reached={i.stage} />
                    {i.stageAt && <p className="mt-4 text-[0.88rem] text-world-muted">Last moved on {i.stageAt}.</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-10 text-world-muted">
                This order has no pieces made to measure.{" "}
                <Link href="/account/orders" className="underline underline-offset-4">
                  Follow the order itself
                </Link>
                .
              </p>
            )
          ) : (
            <>
              <Stages labels={order.steps.map((s) => s.label)} reached={order.steps.filter((s) => s.done).length - 1} dates={order.steps.map((s) => s.at)} />
              {(order.courier || order.trackingNumber) && (
                <dl className="mt-10 grid gap-x-10 sm:grid-cols-2">
                  {[
                    ["Courier", order.courier],
                    ["Tracking number", order.trackingNumber],
                    ["Latest", order.trackingStatus],
                  ]
                    .filter((r): r is [string, string] => !!r[1])
                    .map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-6 border-b border-world-border py-3.5">
                        <dt className={legend}>{k}</dt>
                        <dd className="text-right text-[0.95rem] text-world-text">{v}</dd>
                      </div>
                    ))}
                </dl>
              )}
              <ul className="mt-12 flex flex-col gap-8 border-t border-world-border pt-8">
                {order.items.map((i, n) => (
                  <li key={n}>
                    <Piece item={i} />
                    {i.bespoke && (
                      <p className="mt-3 pl-[5.5rem] text-[0.88rem] text-world-muted">
                        Made to measure · {BESPOKE_STAGES[i.stage]}.{" "}
                        <Link href="/account/bespoke" className="underline underline-offset-4">
                          Follow it in the atelier
                        </Link>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              <dl className="mt-8 border-t border-world-border pt-4 text-[0.95rem]">
                {order.discount > 0 && (
                  <div className="flex justify-between py-1.5 text-world-muted">
                    <dt>Courtesy of the house</dt>
                    <dd>− {formatINR(order.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between py-1.5 text-world-muted">
                  <dt>Delivery</dt>
                  <dd>{order.shippingFee ? formatINR(order.shippingFee) : "Complimentary"}</dd>
                </div>
                <div className="flex justify-between py-1.5 font-display text-[1.35rem] text-world-text">
                  <dt>Total</dt>
                  <dd>{formatINR(order.total)}</dd>
                </div>
              </dl>
            </>
          )}

          <div className="mt-12 flex flex-wrap gap-x-8 gap-y-4 border-t border-world-border pt-8 text-[0.92rem]">
            <Link href="/contact?about=order" className="nav-link text-[0.66rem]">
              Ask about this order
            </Link>
            <Link href="/legal/shipping-returns" className="nav-link text-[0.66rem]">
              Returns & exchanges
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function Piece({ item }: { item: FoundOrder["items"][number] }) {
  return (
    <div className="flex items-center gap-5">
      <span className="relative h-24 w-[4.25rem] shrink-0 overflow-hidden bg-world-surface">{item.image && <Image src={item.image} alt="" fill sizes="68px" className="object-cover" />}</span>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[1.3rem] font-light leading-tight">{item.name}</p>
        <p className="mt-1 text-[0.88rem] text-world-muted">
          {[item.size, item.qty > 1 ? `× ${item.qty}` : null].filter(Boolean).join(" · ")}
        </p>
      </div>
      <p className="shrink-0 text-[0.95rem]">{formatINR(item.price * item.qty)}</p>
    </div>
  );
}

/** A timeline of lozenges: filled up to the stage reached, the current one ringed. */
function Stages({ labels, reached, dates = [] }: { labels: string[]; reached: number; dates?: (string | undefined)[] }) {
  return (
    <ol className="mt-10 grid gap-y-5 sm:flex sm:items-start">
      {labels.map((label, i) => {
        const done = i <= reached;
        const now = i === reached;
        return (
          <li key={label} className="relative flex items-center gap-4 sm:flex-1 sm:flex-col sm:items-center sm:gap-0 sm:text-center" aria-current={now ? "step" : undefined}>
            {i > 0 && (
              <span aria-hidden className="absolute right-1/2 top-[5px] hidden h-px w-full bg-world-text/15 sm:block">
                <span className={`absolute inset-0 origin-left bg-world-accent ${done ? "scale-x-100" : "scale-x-0"}`} />
              </span>
            )}
            <span aria-hidden className={`relative size-[10px] shrink-0 rotate-45 border ${done ? "border-world-accent bg-world-accent" : "border-world-text/35 bg-world-bg"} ${now ? "ring-4 ring-world-accent/15" : ""}`} />
            <span className="sm:mt-3">
              <span className={`label-caps block text-[0.58rem] !tracking-[0.18em] ${now ? "text-world-text" : "text-world-muted"}`}>{label}</span>
              {dates[i] && done && <span className="mt-1 block text-[0.78rem] text-world-muted">{dates[i]}</span>}
            </span>
            <span className="sr-only">{done ? ", done" : ", to come"}</span>
          </li>
        );
      })}
    </ol>
  );
}
