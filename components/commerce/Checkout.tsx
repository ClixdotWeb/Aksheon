"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { clearBag, countOf, CUSTOM_SIZE, findProduct, lineKey, MAX_QTY, setQty, totalOf, useBag, type BagLine } from "@/lib/bag";
import { placeOrder } from "@/app/(house)/actions";
import { formatINR } from "@/lib/format";
import { measuresFor, type Measures } from "@/lib/measures";
import { Field } from "@/components/house/ContactForm";
import { BagItem } from "./BagParts";

const METHODS = [
  { id: "upi", label: "UPI" },
  { id: "card", label: "Credit or debit card" },
  { id: "netbanking", label: "Net banking" },
] as const;

/**
 * "Buy now" carries one piece in the address: /checkout?buy=slug&size=M&qty=1. A custom size's
 * measures never go in the address: they come from where they were saved.
 */
function readBuyNow(params: URLSearchParams, saved: Measures | null): BagLine | null {
  const product = findProduct(params.get("buy") ?? "");
  const size = params.get("size") ?? "";
  if (!product) return null;
  const known = product.variants.some((v) => v.size === size && v.available) || (product.customizable && size === CUSTOM_SIZE);
  if (!known) return null;
  const qty = Math.trunc(Number(params.get("qty")));
  const measures = size === CUSTOM_SIZE ? (measuresFor(product, saved) ?? undefined) : undefined;
  return { slug: product.slug, size, qty: Math.min(MAX_QTY, Math.max(1, qty || 1)), measures };
}

/**
 * Checkout, all on one page (CLAUDE.md §4): contact, delivery and payment down the left, the order
 * beside them, and the confirmation in the same place. Guests welcome.
 * Payment details are never asked for here: the provider's own screen takes them.
 * The order is created on the server (prices, sizes and stock confirmed there, §11.6) and goes to the
 * house (Admin → Orders; made-to-measure pieces also to Custom orders). TODO: then hand over to
 * Razorpay (INR) or Stripe; until then the house confirms payment with the customer.
 */
export function Checkout() {
  const params = useSearchParams();
  const { bag, measures } = useBag();
  const key = params.toString();
  return <CheckoutFor key={key} buyNow={readBuyNow(new URLSearchParams(key), measures)} bag={bag} />;
}

function CheckoutFor({ buyNow, bag }: { buyNow: BagLine | null; bag: BagLine[] }) {
  const [buyQty, setBuyQty] = useState(buyNow?.qty ?? 1);
  const [method, setMethod] = useState<string>("upi");
  const [typed, setTyped] = useState<Record<string, string>>({}); // kept, so the details can be changed
  const [placed, setPlaced] = useState<{ number: string; name: string; email: string; address: string; lines: BagLine[] } | null>(null);
  const [problem, setProblem] = useState("");
  const [placing, start] = useTransition();
  const top = useRef<HTMLDivElement>(null);

  const lines = placed?.lines ?? (buyNow ? [{ ...buyNow, qty: buyQty }] : bag);
  const total = totalOf(lines);

  useEffect(() => {
    if (!placed) return;
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [placed]);

  if (lines.length === 0) {
    return (
      <div className="flex min-h-[60svh] flex-col items-center justify-center px-6 py-24 text-center">
        <h1 className="heading-caps text-[clamp(2rem,4vw,3.2rem)]">Your bag is empty</h1>
        <p className="mt-5 text-world-muted">Pieces you add will wait for you here.</p>
        <Link href="/shop" className="label-caps mt-10 inline-flex min-h-14 items-center rounded-full border border-world-text/80 px-10 transition-colors duration-500 hover:bg-world-text hover:text-world-bg">
          Discover the pieces
        </Link>
      </div>
    );
  }

  const summary = (
    <aside aria-label="Your order" className="bg-house-parchment px-6 py-8 text-house-umber-deep md:px-9 md:py-10 lg:sticky lg:top-[7.5rem] lg:self-start [&_dd]:text-right">
      <h2 className="heading-caps text-[1.5rem]">Your order</h2>
      <ul className="mt-2">
        {lines.map((l) => (
          <BagItem
            key={lineKey(l)}
            line={l}
            onQty={placed ? undefined : (q) => (buyNow ? setBuyQty(q) : setQty(l, q))}
            onRemove={placed || buyNow ? undefined : () => setQty(l, 0)}
          />
        ))}
      </ul>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-[0.95rem]">
        <dt>{countOf(lines) === 1 ? "1 piece" : `${countOf(lines)} pieces`}</dt>
        <dd className="tabular-nums">{formatINR(total)}</dd>
        <dt>Delivery</dt>
        <dd>Confirmed before payment</dd>
        <dt className="-mr-6 mt-3 border-t border-house-umber-deep/20 pt-5 font-display text-[1.4rem]">Total</dt>
        <dd className="mt-3 border-t border-house-umber-deep/20 pt-5 text-[1.2rem] tabular-nums">{formatINR(total)}</dd>
      </dl>
      {total !== null && <p className="mt-3 text-[0.82rem] opacity-70">Inclusive of all taxes</p>}
    </aside>
  );

  if (placed) {
    return (
      <div className="mx-auto grid w-full max-w-[1300px] gap-12 px-5 py-14 md:px-10 md:py-20 lg:grid-cols-[1.15fr_1fr] lg:gap-[6vw]">
        <div ref={top} tabIndex={-1} className="outline-none">
          <p className="label-caps text-[0.68rem] text-house-gold-deep">Confirmation</p>
          <h1 className="mt-5 font-display text-[clamp(2.4rem,5vw,4.4rem)] font-light leading-[1.02]">
            Thank you, <em>{placed.name.split(" ")[0]}</em>
          </h1>
          <p role="status" className="mt-8 max-w-[34rem] border-l-2 border-house-gold pl-5 leading-relaxed">
            Your order <strong className="font-medium">{placed.number}</strong> is with the atelier.
            {placed.lines.some((l) => l.size === CUSTOM_SIZE) && " Your measures go with it to the atelier, who will be in touch about your fitting."} Nothing has been charged yet: the house will write to you to complete payment.
          </p>
          <dl className="mt-10 max-w-[34rem]">
            {[
              ["Confirmation to", placed.email],
              ["Delivery to", placed.address],
              ["Payment", METHODS.find((m) => m.id === method)?.label],
            ].map(([k, v]) => (
              <div key={k} className="grid gap-1 border-t border-world-border py-5 sm:grid-cols-[10rem_1fr]">
                <dt className="label-caps pt-1 text-[0.62rem] text-world-muted">{k}</dt>
                <dd className="break-words">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-5">
            <Link href="/shop" className="label-caps inline-flex min-h-14 items-center rounded-full border border-world-text/80 px-10 transition-colors duration-500 hover:bg-world-text hover:text-world-bg">
              Continue shopping
            </Link>

          </div>
        </div>
        {summary}
      </div>
    );
  }

  const heading = (n: number, title: string) => (
    <h2 className="flex items-baseline gap-5 border-t border-world-text pt-6">
      <span className="font-display text-4xl font-light text-world-accent">{String(n).padStart(2, "0")}</span>
      <span className="font-display text-[1.9rem] font-light">{title}</span>
    </h2>
  );

  return (
    <div className="mx-auto w-full max-w-[1300px] px-5 pb-24 pt-10 md:px-10 md:pb-32 md:pt-14">
      <h1 className="font-display text-[clamp(2.4rem,5vw,4.4rem)] font-light leading-none motion-safe:animate-rise">
        Check<em>out</em>
      </h1>
      <div className="mt-10 grid gap-14 lg:mt-14 lg:grid-cols-[1.15fr_1fr] lg:gap-[6vw]">
        <form
          className="order-2 flex flex-col gap-14 lg:order-1"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setTyped(Object.fromEntries([...f].map(([k, v]) => [k, String(v)])));
            const get = (k: string) => String(f.get(k) ?? "").trim();
            const form = e.currentTarget;
            const snapshot = lines;
            setProblem("");
            start(async () => {
              const r = await placeOrder({
                lines: snapshot,
                email: get("ck-email"),
                phone: get("ck-phone"),
                name: get("ck-name"),
                address: get("ck-address"),
                city: get("ck-city"),
                state: get("ck-state"),
                pincode: get("ck-pincode"),
                method,
              });
              if (!r.ok) {
                setProblem(r.message);
                if (r.field) form.querySelector<HTMLElement>(`[name="${r.field}"]`)?.focus();
                return;
              }
              setPlaced({
                number: String(r.data?.number ?? ""),
                name: get("ck-name"),
                email: get("ck-email"),
                address: [get("ck-address"), get("ck-city"), get("ck-state"), get("ck-pincode")].filter(Boolean).join(", "),
                lines: snapshot,
              });
              if (!buyNow) clearBag();
            });
          }}
        >
          <section>
            {heading(1, "Contact")}
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <Field id="ck-email" defaultValue={typed["ck-email"]} label="Email" type="email" autoComplete="email" />
              <Field id="ck-phone" defaultValue={typed["ck-phone"]} label="Phone or WhatsApp" type="tel" autoComplete="tel" />
            </div>
            <p className="mt-5 text-[0.9rem] text-world-muted">
              Have an account?{" "}
              <Link href="/account/login" className="underline underline-offset-4">
                Sign in
              </Link>
              , or continue as a guest.
            </p>
          </section>

          <section>
            {heading(2, "Delivery")}
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field id="ck-name" defaultValue={typed["ck-name"]} label="Full name" type="text" autoComplete="name" />
              </div>
              <div className="sm:col-span-2">
                <Field id="ck-address" defaultValue={typed["ck-address"]} label="Address" type="text" autoComplete="street-address" />
              </div>
              <Field id="ck-city" defaultValue={typed["ck-city"]} label="City" type="text" autoComplete="address-level2" />
              <Field id="ck-state" defaultValue={typed["ck-state"]} label="State" type="text" autoComplete="address-level1" />
              <Field id="ck-pincode" defaultValue={typed["ck-pincode"]} label="Pincode" type="text" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{6}" maxLength={6} title="Six digits" />
            </div>
          </section>

          <section>
            {heading(3, "Payment")}
            <fieldset className="mt-6">
              <legend className="sr-only">Payment method</legend>
              {METHODS.map((m) => (
                <label key={m.id} className="flex min-h-16 cursor-pointer items-center gap-5 border-b border-world-border">
                  <input type="radio" name="ck-method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="peer sr-only" />
                  <span aria-hidden className="size-[11px] rotate-45 border border-world-text/60 transition-colors duration-300 peer-checked:border-house-gold peer-checked:bg-house-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-world-accent" />
                  {m.label}
                </label>
              ))}
            </fieldset>
            <p className="mt-5 text-[0.9rem] leading-relaxed text-world-muted">Payment details are entered on the payment provider&rsquo;s own secure screen, never on this page.</p>
          </section>

          <div>
            <button
              type="submit"
              disabled={total === null || placing}
              className="label-caps min-h-14 w-full border border-world-text bg-world-text text-world-bg transition-colors duration-500 enabled:hover:bg-transparent enabled:hover:text-world-text disabled:cursor-not-allowed disabled:opacity-40"
            >
              {total === null ? "Price to be confirmed" : placing ? "Placing your order" : `Place order · ${formatINR(total)}`}
            </button>
            {problem && (
              <p role="alert" className="mt-4 text-[0.92rem] text-world-text">
                {problem}
              </p>
            )}
            {total === null && <p className="mt-4 text-[0.9rem] text-world-muted">A piece in this order has no price yet, so it cannot be ordered.</p>}
            <p className="mt-5 text-[0.86rem] text-world-muted">
              By placing an order you agree to the{" "}
              <Link href="/legal/terms" className="underline underline-offset-4">
                terms
              </Link>{" "}
              and{" "}
              <Link href="/legal/shipping-returns" className="underline underline-offset-4">
                returns policy
              </Link>
              .
            </p>
          </div>
        </form>
        <div className="order-1 lg:order-2">{summary}</div>
      </div>
    </div>
  );
}
