"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { clearBag, countOf, CUSTOM_SIZE, findProduct, lineKey, MAX_QTY, setQty, totalOf, useBag, type BagLine } from "@/lib/bag";
import { checkCoupon, placeOrder, quoteDelivery } from "@/app/(house)/actions";
import { stateOf, type DeliveryQuote } from "@/lib/delivery";
import { formatINR } from "@/lib/format";
import { measuresFor, type Measures } from "@/lib/measures";
import { checkPicked, type Picked } from "@/lib/personalise";
import { campaignCode, track, visitSession } from "@/lib/track";
import { Field } from "@/components/house/ContactForm";
import { BagItem } from "./BagParts";

const METHODS = [
  { id: "upi", label: "UPI" },
  { id: "card", label: "Credit or debit card" },
  { id: "netbanking", label: "Net banking" },
  { id: "cod", label: "Cash on delivery" },
] as const;

/**
 * "Buy now" carries one piece in the address: /checkout?buy=slug&size=M&qty=1 (and its customisation
 * as opt=JSON). A custom size's measures never go in the address: they come from where they were saved.
 */
function readBuyNow(params: URLSearchParams, saved: Measures | null): BagLine | null {
  const product = findProduct(params.get("buy") ?? "");
  const size = params.get("size") ?? "";
  if (!product) return null;
  const known = product.variants.some((v) => v.size === size && v.available) || (product.customizable && size === CUSTOM_SIZE);
  if (!known) return null;
  const qty = Math.trunc(Number(params.get("qty")));
  const measures = size === CUSTOM_SIZE ? (measuresFor(product, saved) ?? undefined) : undefined;
  let options: Picked | undefined;
  try {
    const raw = JSON.parse(params.get("opt") ?? "null");
    if (raw !== null) {
      const checked = checkPicked(product, raw);
      if (!checked.ok) return null;
      options = checked.picked;
    }
  } catch {
    return null;
  }
  return { slug: product.slug, size, qty: Math.min(MAX_QTY, Math.max(1, qty || 1)), measures, options };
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
  const [placed, setPlaced] = useState<{ number: string; name: string; email: string; address: string; lines: BagLine[]; delivery?: string; from?: string; to?: string } | null>(null);
  const [problem, setProblem] = useState("");
  // A coupon: typed, checked by the server, then shown as a line in the order
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number; summary: string; addon: string | null } | null>(null);
  const [couponNote, setCouponNote] = useState("");
  const [checking, startCheck] = useTransition();
  const [consent, setConsent] = useState(false);
  // Delivery: the pincode's choices (from the house's zones), the one chosen, and a gift
  const [pincode, setPincode] = useState("");
  const [region, setRegion] = useState("");
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [quoteNote, setQuoteNote] = useState("");
  const [quoting, startQuote] = useTransition();
  const [deliveryId, setDeliveryId] = useState("STANDARD");
  const [gift, setGift] = useState(false);
  const [giftMessage, setGiftMessage] = useState("");
  const [hidePrices, setHidePrices] = useState(true);
  const [filled, setFilled] = useState<Record<string, string>>({});
  const { wishlist } = useBag();
  const [placing, start] = useTransition();
  const top = useRef<HTMLDivElement>(null);

  const lines = placed?.lines ?? (buyNow ? [{ ...buyNow, qty: buyQty }] : bag);
  const subtotal = totalOf(lines);
  const option = quote?.options.find((o) => o.id === deliveryId) ?? quote?.options[0] ?? null;
  const total = subtotal === null ? null : subtotal - (coupon?.discount ?? 0) + (option?.fee ?? 0);
  // Ask for the delivery choices whenever the pincode or the pieces change
  const linesKey = JSON.stringify(lines.map((l) => [l.slug, l.size, l.qty, l.options]));
  useEffect(() => {
    if (!/^[1-9]\d{5}$/.test(pincode) || placed) return;
    startQuote(async () => {
      const r = await quoteDelivery({ pincode, lines: JSON.parse(linesKey).map(([slug, size, qty, options]: [string, string, number, BagLine["options"]]) => ({ slug, size, qty, options })) });
      if (r.ok) {
        setQuote(r.data as unknown as DeliveryQuote);
        setQuoteNote("");
      } else {
        setQuote(null);
        setQuoteNote(r.message);
      }
    });
  }, [pincode, linesKey, placed]);
  const contactDone = Boolean(filled["ck-email"]?.includes("@") && (filled["ck-phone"] ?? "").replace(/\D/g, "").length >= 8);
  const deliveryDone = Boolean(filled["ck-name"] && filled["ck-address"] && quote);
  const apply = () =>
    startCheck(async () => {
      const email = (document.getElementById("ck-email") as HTMLInputElement | null)?.value ?? "";
      const r = await checkCoupon({ code, email, lines });
      if (r.ok) {
        const d = r.data as { code: string; discount: number; addon: string | null };
        setCoupon({ code: d.code, discount: d.discount, summary: r.message, addon: d.addon });
        setCouponNote("");
      } else {
        setCoupon(null);
        setCouponNote(r.message);
      }
    });

  // The customizer's funnel: custom pieces reached checkout, then were ordered.
  const customLines = lines.filter((l) => l.options || l.size === CUSTOM_SIZE);
  const customKey = customLines.map((l) => l.slug).join(",");
  useEffect(() => {
    for (const slug of customKey ? customKey.split(",") : []) track(placed ? "ORDER" : "CHECKOUT", slug);
  }, [customKey, placed]);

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
        <dd className="tabular-nums">{formatINR(subtotal)}</dd>
        {coupon && (
          <>
            <dt>
              {coupon.code}
              {!placed && (
                <button type="button" onClick={() => setCoupon(null)} className="ml-3 text-[0.8rem] underline underline-offset-4 opacity-70">
                  Remove
                </button>
              )}
            </dt>
            <dd className="tabular-nums">{coupon.addon ? `A free ${coupon.addon.toLowerCase()}` : `− ${formatINR(coupon.discount)}`}</dd>
          </>
        )}
        <dt>{option ? option.name : "Delivery"}</dt>
        <dd className="tabular-nums">{option ? (option.fee ? formatINR(option.fee) : "Complimentary") : quoting ? "Checking…" : "Enter your pincode"}</dd>
        <dt className="-mr-6 mt-3 border-t border-house-umber-deep/20 pt-5 font-display text-[1.4rem]">Total</dt>
        <dd className="mt-3 border-t border-house-umber-deep/20 pt-5 text-[1.2rem] tabular-nums">{formatINR(total)}</dd>
      </dl>
      {total !== null && <p className="mt-3 text-[0.82rem] opacity-70">Inclusive of all taxes</p>}
      {(placed?.from || option) && (
        <p className="mt-5 flex items-start gap-3 border-t border-house-umber-deep/20 pt-5 text-[0.95rem]">
          <span aria-hidden className="mt-[0.55rem] size-1.5 shrink-0 rotate-45 bg-house-gold-deep" />
          <span>
            Arrives <span className="font-medium">{arrives(placed?.from ?? option!.from, placed?.to ?? option!.to)}</span>
            {quote && quote.atelierDays > 1 && !placed && <span className="block text-[0.82rem] opacity-70">Made for you in the atelier first</span>}
          </span>
        </p>
      )}
      <ul className="mt-5 flex flex-col gap-2 border-t border-house-umber-deep/20 pt-5 text-[0.84rem] opacity-80">
        <li>Arrives in the house&rsquo;s signature box, wrapped in tissue</li>
        <li>Insured, and signed for on delivery</li>
        <li>
          Exchanges as in our{" "}
          <Link href="/legal/shipping-returns" className="underline underline-offset-4">
            returns policy
          </Link>
        </li>
      </ul>
      {!placed && (
        <div className="mt-6 border-t border-house-umber-deep/20 pt-5">
          <label htmlFor="ck-coupon" className="label-caps text-[0.62rem] opacity-80">
            A code from the house
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id="ck-coupon"
              name="ck-coupon"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (code.trim()) apply();
                }
              }}
              autoComplete="off"
              className="min-h-11 min-w-0 flex-1 border-b border-house-umber-deep/40 bg-transparent text-[0.95rem] tracking-[0.08em] outline-none focus:border-house-umber-deep"
            />
            <button type="button" onClick={apply} disabled={!code.trim() || checking} className="label-caps min-h-11 border border-house-umber-deep/60 px-5 text-[0.62rem] transition-colors hover:bg-house-umber-deep hover:text-house-parchment disabled:opacity-40">
              {checking ? "Checking" : "Apply"}
            </button>
          </div>
          {(couponNote || coupon) && (
            <p role="status" className="mt-2 text-[0.84rem] leading-relaxed opacity-80">
              {couponNote || coupon?.summary}
            </p>
          )}
        </div>
      )}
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
            {placed.lines.some((l) => l.size === CUSTOM_SIZE) && " Your measures go with it to the atelier, who will be in touch about your fitting."} {method === "cod" ? "You pay in cash when it arrives." : "Nothing has been charged yet: the house will write to you to complete payment."}
          </p>
          <dl className="mt-10 max-w-[34rem]">
            {[
              ["Confirmation to", placed.email],
              ["Delivery to", placed.address],
              ...(placed.from ? [["Arrives", `${arrives(placed.from, placed.to!)} · ${placed.delivery}`]] : []),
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
      <ol aria-label="Steps" className="label-caps mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.62rem]">
        {[
          ["Contact", contactDone],
          ["Delivery", deliveryDone],
          ["Payment", false],
        ].map(([label, done], i) => (
          <li key={String(label)} className="flex items-center gap-4">
            {i > 0 && <span aria-hidden className="h-px w-8 bg-world-text/25 sm:w-14" />}
            <a href={`#ck-step-${i + 1}`} className={`flex items-center gap-2.5 ${done ? "text-world-text" : "text-world-muted"}`}>
              <span aria-hidden className={`size-2 rotate-45 border ${done ? "border-house-gold bg-house-gold" : "border-world-text/40"}`} />
              {label}
              {done && <span className="sr-only"> (done)</span>}
            </a>
          </li>
        ))}
      </ol>
      <div className="mt-10 grid gap-14 lg:mt-14 lg:grid-cols-[1.15fr_1fr] lg:gap-[6vw]">
        <form
          className="order-2 flex flex-col gap-14 lg:order-1"
          onInput={(e) => {
            const t = e.target as HTMLInputElement;
            if (t.id) setFilled((was) => ({ ...was, [t.id]: t.value }));
          }}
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
                coupon: coupon?.code,
                campaign: campaignCode(),
                session: visitSession(),
                consent,
                wishlist,
                delivery: option?.id,
                gift: gift ? { message: giftMessage, hidePrices } : null,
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
                delivery: String(r.data?.delivery ?? ""),
                from: String(r.data?.from ?? ""),
                to: String(r.data?.to ?? ""),
              });
              if (!buyNow) clearBag();
            });
          }}
        >
          <section id="ck-step-1" className="scroll-mt-28">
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
            <label className="mt-6 flex cursor-pointer items-start gap-3 text-[0.92rem] leading-relaxed">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1.5 size-4 shrink-0 accent-[var(--world-text)]" />
              <span>
                Hear from the house about new collections and private appointments, by WhatsApp or email.
                <span className="block text-[0.84rem] text-world-muted">Optional. You can stop at any time.</span>
              </span>
            </label>
          </section>

          <section id="ck-step-2" className="scroll-mt-28">
            {heading(2, "Delivery")}
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field id="ck-name" defaultValue={typed["ck-name"]} label="Full name" type="text" autoComplete="name" />
              </div>
              <div className="sm:col-span-2">
                <Field id="ck-address" defaultValue={typed["ck-address"]} label="House, street and area" type="text" autoComplete="street-address" />
              </div>
              <Field
                id="ck-pincode"
                value={pincode}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setPincode(v);
                  const st = stateOf(v);
                  if (st) setRegion(st);
                }}
                label="Pincode"
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                pattern="[0-9]{6}"
                maxLength={6}
                title="Six digits"
              />
              <Field id="ck-city" defaultValue={typed["ck-city"]} label="City" type="text" autoComplete="address-level2" />
              <div className="sm:col-span-2">
                <Field id="ck-state" value={region} onChange={(e) => setRegion(e.target.value)} label="State" type="text" autoComplete="address-level1" />
              </div>
            </div>

            {/* How it travels, and when it arrives */}
            <fieldset className="mt-10" aria-busy={quoting}>
              <legend className="label-caps text-[0.62rem] text-world-muted">Delivery</legend>
              {!quote ? (
                <p className="mt-4 border-y border-world-border py-5 text-[0.95rem] text-world-muted">{quoting ? "Finding the delivery to your pincode…" : quoteNote || "Enter your pincode to see when your piece arrives."}</p>
              ) : (
                <div className="mt-4 flex flex-col gap-3">
                  {quote.options.map((o) => (
                    <label key={o.id} className={`flex cursor-pointer items-start gap-5 border px-5 py-4 transition-colors duration-300 ${(option?.id ?? "STANDARD") === o.id ? "border-world-text" : "border-world-border hover:border-world-text/50"}`}>
                      <input type="radio" name="ck-delivery" value={o.id} checked={(option?.id ?? "STANDARD") === o.id} onChange={() => setDeliveryId(o.id)} className="peer sr-only" />
                      <span aria-hidden className="mt-2 size-[11px] shrink-0 rotate-45 border border-world-text/60 transition-colors duration-300 peer-checked:border-house-gold peer-checked:bg-house-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-world-accent" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                          <span className="text-[1rem]">{o.name}</span>
                          <span className="tabular-nums">{o.fee ? formatINR(o.fee) : "Complimentary"}</span>
                        </span>
                        <span className="mt-1 block text-[0.95rem]">
                          Arrives <span className="font-medium">{arrives(o.from, o.to)}</span>
                        </span>
                        <span className="block text-[0.84rem] text-world-muted">{o.note}</span>
                      </span>
                    </label>
                  ))}
                  <p className="text-[0.84rem] text-world-muted">
                    Delivering to {quote.state ?? "your pincode"}
                    {!quote.cod && " · cash on delivery is not offered here"}
                  </p>
                </div>
              )}
            </fieldset>

            {/* A gift */}
            <div className="mt-8 border-t border-world-border pt-6">
              <label className="flex cursor-pointer items-start gap-3 text-[0.98rem]">
                <input type="checkbox" checked={gift} onChange={(e) => setGift(e.target.checked)} className="mt-1.5 size-4 shrink-0 accent-[var(--world-text)]" />
                <span>
                  This is a gift
                  <span className="block text-[0.86rem] text-world-muted">A handwritten card from the house, complimentary.</span>
                </span>
              </label>
              {gift && (
                <div className="mt-5 flex flex-col gap-4 pl-7">
                  <label className="block">
                    <span className="label-caps block text-[0.62rem] text-world-muted">Your message</span>
                    <textarea value={giftMessage} onChange={(e) => setGiftMessage(e.target.value.slice(0, 300))} rows={3} className="mt-2 w-full border-b border-world-text/35 bg-transparent py-2 text-[0.98rem] outline-none focus:border-world-text" />
                    <span className="mt-1 block text-right text-[0.78rem] tabular-nums text-world-muted">{giftMessage.length} / 300</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 text-[0.92rem]">
                    <input type="checkbox" checked={hidePrices} onChange={(e) => setHidePrices(e.target.checked)} className="size-4 accent-[var(--world-text)]" />
                    Leave the prices off the packing slip
                  </label>
                </div>
              )}
            </div>
          </section>

          <section id="ck-step-3" className="scroll-mt-28">
            {heading(3, "Payment")}
            <fieldset className="mt-6">
              <legend className="sr-only">Payment method</legend>
              {METHODS.map((m) => (
                <label key={m.id} className="flex min-h-16 cursor-pointer items-center gap-5 border-b border-world-border">
                  <input type="radio" name="ck-method" value={m.id} checked={method === m.id} disabled={m.id === "cod" && quote?.cod === false} onChange={() => setMethod(m.id)} className="peer sr-only" />
                  <span aria-hidden className="size-[11px] rotate-45 border border-world-text/60 transition-colors duration-300 peer-checked:border-house-gold peer-checked:bg-house-gold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-world-accent" />
                  <span className={m.id === "cod" && quote?.cod === false ? "text-world-muted line-through" : ""}>{m.label}</span>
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

/** "Tue, 15 Dec – Thu, 17 Dec" (or one day). */
function arrives(from: string, to: string) {
  const d = (iso: string) => new Date(`${iso}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  return from === to ? d(from) : `${d(from)} – ${d(to)}`;
}
