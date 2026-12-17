"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { Product } from "@/lib/types";
import { checkEarlyOrder, earlyWindow, type EarlyOrderRequest } from "@/lib/early-order";
import { DEFAULT_TIME_ZONE } from "@/lib/format";
import { DatePicker } from "@/components/house/DatePicker";
import { useSize } from "./SizeChoice";

type Field = "neededBy" | "name" | "phone" | "email" | "note";
const showDate = (d: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: DEFAULT_TIME_ZONE }).format(new Date(`${d}T12:00:00+05:30`));

/**
 * Request an early order: for a handcrafted-to-order piece wanted sooner than its usual time. The
 * customer gives the date they need it by and how to reach them; the atelier answers whether it can be
 * done, and nothing is charged until it can. Shut (with a line saying so) while the atelier is full.
 */
export function EarlyOrder({ product, qty }: { product: Product; qty: number }) {
  const { size } = useSize();
  const id = useId();
  // The dates it may ask for, worked out when the form is opened (so they are today's, and the page
  // itself is still built ahead of time): null while shut.
  const [span, setSpan] = useState<{ from: string; to: string } | null>(null);
  const open = span !== null;
  const [form, setForm] = useState<Record<Field, string>>({ neededBy: "", name: "", phone: "", email: "", note: "" });
  const [wrong, setWrong] = useState<Partial<Record<keyof EarlyOrderRequest, string>>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  if (!product.earlyOrder) return null;
  if (!product.earlyOrder.open)
    return (
      <p className="text-[0.86rem] leading-relaxed text-world-muted">
        Early orders are paused while the atelier is full.{" "}
        <Link href="/contact?about=piece" className="underline underline-offset-4 hover:text-world-text">
          Ask the concierge
        </Link>{" "}
        if your date is close.
      </p>
    );

  const set = (f: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((was) => ({ ...was, [f]: e.target.value }));
    if (wrong[f]) setWrong((was) => ({ ...was, [f]: undefined }));
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const request: EarlyOrderRequest = { slug: product.slug, size: size ?? "", qty, ...form };
    const found = checkEarlyOrder(request, product);
    setWrong(found);
    if (Object.keys(found).length) return;
    setState("sending");
    try {
      const res = await fetch("/api/early-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request) });
      const answer = await res.json().catch(() => ({}));
      if (res.ok) return setState("sent");
      if (answer.fields) setWrong(answer.fields);
      setState("failed");
    } catch {
      setState("failed");
    }
  };

  if (state === "sent")
    return (
      <div role="status" className="border-t border-world-text/20 pt-6">
        <p className="label-caps text-[0.66rem] text-world-muted">Early order requested</p>
        <p className="mt-3 font-display text-[1.25rem] font-light leading-snug text-world-text">The atelier has your request for {showDate(form.neededBy)}.</p>
        <p className="mt-2 text-[0.9rem] leading-relaxed text-world-muted">
          We will write to you within one working day to say whether it can be made in time. Nothing is charged until it can.
        </p>
      </div>
    );

  const input =
    "mt-2 w-full border-b border-world-text/35 bg-transparent py-2 text-[0.95rem] text-world-text transition-colors duration-300 placeholder:text-world-muted/70 focus:border-world-text focus:outline-none aria-[invalid=true]:border-[color:var(--world-accent)]";
  const field = (f: Field, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`${id}-${f}`} className="label-caps text-[0.62rem] text-world-muted">
        {label}
      </label>
      <input id={`${id}-${f}`} value={form[f]} onChange={set(f)} aria-invalid={Boolean(wrong[f])} aria-describedby={wrong[f] ? `${id}-${f}-note` : undefined} className={input} {...props} />
      {wrong[f] && (
        <p id={`${id}-${f}-note`} className="mt-1.5 text-[0.8rem] text-world-text">
          {wrong[f]}
        </p>
      )}
    </div>
  );

  return (
    <div className="border-t border-world-text/20 pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p className="max-w-[22rem] text-[0.9rem] leading-relaxed text-world-muted">
          Needed sooner? When the atelier has room, it can be made in as little as {product.earlyOrder.soonestDays} days.
        </p>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-form`}
          onClick={() => setSpan(open ? null : earlyWindow(product))}
          className="label-caps min-h-11 text-[0.66rem] text-world-text underline decoration-world-text/40 underline-offset-[6px] transition-colors hover:decoration-world-text"
        >
          {open ? "Close" : "Request early order"}
        </button>
      </div>

      {span && (
        <form id={`${id}-form`} noValidate onSubmit={send} className="mt-6 flex flex-col gap-6">
          <p className="text-[0.86rem] leading-relaxed text-world-muted">
            {size ? (
              <>
                For size <span className="text-world-text">{size}</span>, quantity <span className="text-world-text">{qty}</span>.
              </>
            ) : (
              <span className={wrong.size ? "text-world-text" : undefined}>Please choose a size above first.</span>
            )}{" "}
            The atelier confirms each request before anything is charged.
          </p>
          <div>
            <label htmlFor={`${id}-neededBy`} className="label-caps text-[0.62rem] text-world-muted">
              Needed by
            </label>
            <DatePicker
              id={`${id}-neededBy`}
              label="Needed by"
              min={span.from}
              max={span.to}
              value={form.neededBy}
              onChange={(v) => {
                setForm((was) => ({ ...was, neededBy: v }));
                if (wrong.neededBy) setWrong((was) => ({ ...was, neededBy: undefined }));
              }}
              invalid={Boolean(wrong.neededBy)}
              describedBy={wrong.neededBy ? `${id}-neededBy-note` : undefined}
              className="mt-2"
            />
            {wrong.neededBy && (
              <p id={`${id}-neededBy-note`} className="mt-1.5 text-[0.8rem] text-world-text">
                {wrong.neededBy}
              </p>
            )}
          </div>
          <p className="-mt-4 text-[0.8rem] text-world-muted">
            Between {showDate(span.from)} and {showDate(span.to)}.
          </p>
          <div className="grid gap-6 sm:grid-cols-2">
            {field("name", "Your name", { autoComplete: "name", required: true })}
            {field("phone", "Phone or WhatsApp", { type: "tel", autoComplete: "tel", inputMode: "tel", required: true })}
          </div>
          {field("email", "Email", { type: "email", autoComplete: "email", required: true })}
          <div>
            <label htmlFor={`${id}-note`} className="label-caps text-[0.62rem] text-world-muted">
              The occasion (optional)
            </label>
            <textarea id={`${id}-note`} value={form.note} onChange={set("note")} rows={2} maxLength={1000} className={`${input} resize-none`} />
          </div>
          {state === "failed" && (
            <p role="alert" className="text-[0.86rem] text-world-text">
              The request could not be sent. Please check the form, or try again in a moment.
            </p>
          )}
          <button
            type="submit"
            disabled={state === "sending"}
            className="label-caps min-h-14 border border-world-text text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg disabled:opacity-50"
          >
            {state === "sending" ? "Sending" : "Request early order"}
          </button>
        </form>
      )}
    </div>
  );
}
