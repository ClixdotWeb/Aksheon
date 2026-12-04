import Link from "next/link";
import { Ornament } from "@/components/house/Ornament";

// TODO (CLAUDE.md §12): every figure here (days, windows, charges) is a proposal for the house to
// confirm, as is the policy for made-to-order and custom pieces. Content moves to the CMS later.
const UPDATED = "4 December 2026";

const GLANCE: [string, string][] = [
  ["Ready to ship", "Dispatched in 2 to 4 working days"],
  ["Made to order", "Dispatched in the time shown on each piece"],
  ["Across India", "Complimentary, insured delivery"],
  ["Returns", "Within 7 days, on ready-to-ship pieces"],
];

type Part = { id: string; title: string; body: React.ReactNode };

const link = "underline underline-offset-4 hover:text-world-text";

// Kept short on purpose: one or two plain sentences a part.
const PARTS: Part[] = [
  {
    id: "dispatch",
    title: "Dispatch",
    body: (
      <p>
        Ready-to-ship pieces leave in 2 to 4 working days. Made-to-order pieces take the time shown on the piece, and custom sizes about a week more. Need it sooner? Use &ldquo;Request early order&rdquo; on the piece.
      </p>
    ),
  },
  {
    id: "delivery",
    title: "Delivery",
    body: (
      <p>
        Free and insured across India, arriving in 2 to 5 working days, with tracking by email and WhatsApp. International delivery is shown at checkout.
      </p>
    ),
  },
  {
    id: "returns",
    title: "Returns",
    body: (
      <p>
        Ready-to-ship pieces can be returned within 7 days, unworn and with tags. Made-to-order and custom pieces are made for you, so we alter them free instead.
      </p>
    ),
  },
  {
    id: "help",
    title: "Need help?",
    body: (
      <p>
        Start a return from{" "}
        <Link href="/account/orders" className={link}>
          your orders
        </Link>
        , or{" "}
        <Link href="/contact?about=order" className={link}>
          write to us
        </Link>
        . If anything arrives damaged, tell us within 48 hours and we will replace it.
      </p>
    ),
  },
];

/** Shipping & Returns (house world): how pieces are dispatched, delivered, packed, returned and cancelled. */
export function ShippingReturns() {
  return (
    <article className="pb-24 md:pb-32">
      <header className="mx-auto max-w-3xl px-6 pt-24 text-center">
        <p className="label-caps text-world-accent-alt">The House</p>
        <h1 className="mt-6 font-display text-5xl font-light text-world-text">Shipping &amp; Returns</h1>
        <p className="mx-auto mt-6 max-w-xl leading-relaxed text-world-muted">How your piece reaches you, and what to do if it is not quite right.</p>
        <Ornament className="mx-auto mt-12 w-40" />
      </header>

      <div className="mx-auto mt-16 max-w-5xl px-5 md:px-10">
        {/* At a glance */}
        <ul className="grid grid-cols-2 border-y border-world-border lg:grid-cols-4">
          {GLANCE.map(([title, line], i) => (
            <li key={title} className={`px-4 py-7 text-center md:px-6 ${i % 2 ? "border-l border-world-border" : ""} ${i === 2 ? "border-t border-world-border lg:border-l lg:border-t-0" : ""} ${i === 3 ? "border-t lg:border-t-0" : ""}`}>
              <p className="label-caps text-[0.64rem] text-world-muted">{title}</p>
              <p className="mt-3 font-display text-[1.2rem] leading-snug text-world-text">{line}</p>
            </li>
          ))}
        </ul>

        {/* In full: a title on the left, its text on the right */}
        <div className="mt-4 md:mt-6">
          {PARTS.map((part) => (
            <section key={part.id} id={part.id} aria-labelledby={`${part.id}-title`} className="grid scroll-mt-28 gap-4 border-t border-world-border first:border-t-0 py-8 md:grid-cols-[14rem_1fr] md:gap-12 md:py-10">
              <h2 id={`${part.id}-title`} className="font-display text-[1.6rem] font-light leading-tight text-world-text">
                {part.title}
              </h2>
              <div className="max-w-[40rem] text-[0.98rem] leading-[1.75] text-world-muted">{part.body}</div>
            </section>
          ))}
          <p className="border-t border-world-border pt-8 text-[0.82rem] text-world-muted">Last updated {UPDATED}.</p>
        </div>
      </div>
    </article>
  );
}
