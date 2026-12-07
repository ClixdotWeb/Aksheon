"use client";

import { useState } from "react";
import { addCustomerNote, createOrderFor, giveCoupon, logMessage } from "@/app/admin/(panel)/customers/actions";
import { ActionForm, Input, Select, SubmitButton, Textarea } from "../forms";
import { CloseIcon, PlusIcon } from "../icons";
import { buttonClass } from "../ui";

type P = { id: string; name: string; price: number | null; sizes: string[] };

/** Message · Give coupon · Add note · Create order, each a small panel under the bar. */
export function QuickActions({ customer, products }: { customer: { id: string; first: string; phone: string | null; email: string }; products: P[] }) {
  const [open, setOpen] = useState<"message" | "coupon" | "note" | "order" | null>(null);
  const tab = (k: NonNullable<typeof open>, label: string) => (
    <button type="button" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)} className={buttonClass(open === k ? "primary" : "outline")}>
      {label}
    </button>
  );
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {tab("message", "Message")}
        {tab("coupon", "Give coupon")}
        {tab("note", "Add note")}
        {tab("order", "Create order")}
      </div>
      {open && (
        <div className="relative mt-3 rounded-[14px] border border-(--admin-line) bg-(--admin-canvas)/40 p-4">
          <button type="button" onClick={() => setOpen(null)} aria-label="Close" className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-lg text-world-muted hover:bg-world-text/[0.05]">
            <CloseIcon className="text-[0.8rem]" />
          </button>
          {open === "message" && <Message customer={customer} done={() => setOpen(null)} />}
          {open === "coupon" && (
            <ActionForm action={giveCoupon} onDone={(r) => r.ok && setOpen(null)} className="grid gap-3 sm:grid-cols-4 sm:items-end">
              <input type="hidden" name="id" value={customer.id} />
              <Select label="Kind" name="type" options={[["PERCENT", "% off"], ["FLAT", "₹ off"], ["FREE_ADDON", "A free add-on"]]} />
              <Input label="How much" name="value" inputMode="numeric" placeholder="e.g. 10" />
              <Input label="Valid for (days)" name="days" inputMode="numeric" defaultValue="30" />
              <SubmitButton>Make coupon</SubmitButton>
              <Input label="Free add-on (if chosen)" name="addon" placeholder="Hand-embroidered monogram" className="sm:col-span-2" />
              <p className="text-[0.78rem] text-world-muted sm:col-span-2">A code for {customer.first} alone, used once. It appears in Marketing → Coupons.</p>
            </ActionForm>
          )}
          {open === "note" && (
            <ActionForm action={addCustomerNote} reset onDone={(r) => r.ok && setOpen(null)} className="flex flex-col gap-3">
              <input type="hidden" name="id" value={customer.id} />
              <Textarea label="Note for the team" name="note" rows={3} placeholder={`e.g. ${customer.first} prefers fittings on Saturday mornings`} />
              <div>
                <SubmitButton>Add note</SubmitButton>
              </div>
            </ActionForm>
          )}
          {open === "order" && <NewOrder customerId={customer.id} products={products} done={() => setOpen(null)} />}
        </div>
      )}
    </div>
  );
}

function Message({ customer, done }: { customer: { id: string; first: string; phone: string | null; email: string }; done: () => void }) {
  const [body, setBody] = useState("");
  const [channel, setChannel] = useState(customer.phone ? "WhatsApp" : "Email");
  const href =
    channel === "WhatsApp" && customer.phone
      ? `https://wa.me/${customer.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(body)}`
      : `mailto:${customer.email}?subject=${encodeURIComponent("From the House of Akshat Nair")}&body=${encodeURIComponent(body)}`;
  return (
    <ActionForm action={logMessage} reset onDone={(r) => r.ok && done()} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={customer.id} />
      <input type="hidden" name="channel" value={channel} />
      <div className="flex gap-1" role="group" aria-label="By">
        {(customer.phone ? ["WhatsApp", "Email"] : ["Email"]).map((c) => (
          <button key={c} type="button" aria-pressed={channel === c} onClick={() => setChannel(c)} className={`min-h-8 rounded-lg px-3 text-[0.8rem] font-medium ${channel === c ? "bg-house-ink text-house-ivory" : "text-world-muted hover:bg-world-text/[0.05]"}`}>
            {c}
          </button>
        ))}
      </div>
      <textarea name="body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder={`Dear ${customer.first},\n\n`} className="w-full rounded-[12px] border border-world-text/[0.14] bg-house-white px-3 py-2 text-[0.9rem] outline-none focus:border-house-gold-deep" />
      <div className="flex items-center justify-between gap-3">
        <p className="text-[0.76rem] text-world-muted">Opens {channel} to send, and keeps it on their timeline.</p>
        {/* Opened on the click itself (a window opened after the server answers may be blocked), then kept on the timeline */}
        <span onClick={() => body.trim() && window.open(href, "_blank", "noopener")}>
          <SubmitButton disabled={!body.trim()}>Send by {channel}</SubmitButton>
        </span>
      </div>
    </ActionForm>
  );
}

function NewOrder({ customerId, products, done }: { customerId: string; products: P[]; done: () => void }) {
  const priced = products.filter((p) => p.price !== null);
  const [lines, setLines] = useState([{ productId: priced[0]?.id ?? "", size: priced[0]?.sizes[0] ?? "", qty: 1 }]);
  const set = (i: number, patch: Partial<(typeof lines)[number]>) => setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const total = lines.reduce((n, l) => n + (priced.find((p) => p.id === l.productId)?.price ?? 0) * l.qty, 0);
  const cell = "min-h-9 rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-[0.84rem] outline-none focus:border-house-gold-deep";
  return (
    <ActionForm action={createOrderFor} onDone={(r) => r.ok && done()} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={customerId} />
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <ul className="flex flex-col gap-2">
        {lines.map((l, i) => {
          const p = priced.find((x) => x.id === l.productId);
          return (
            <li key={i} className="grid grid-cols-[minmax(0,1fr)_6rem_4.5rem_2rem] gap-2">
              <select value={l.productId} onChange={(e) => set(i, { productId: e.target.value, size: priced.find((x) => x.id === e.target.value)?.sizes[0] ?? "" })} aria-label="Piece" className={cell}>
                {priced.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · ₹ {x.price!.toLocaleString("en-IN")}
                  </option>
                ))}
              </select>
              <select value={l.size} onChange={(e) => set(i, { size: e.target.value })} aria-label="Size" className={cell}>
                {(p?.sizes.length ? p.sizes : ["One size"]).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <input value={l.qty} onChange={(e) => set(i, { qty: Math.max(1, Math.min(10, Number(e.target.value) || 1)) })} inputMode="numeric" aria-label="Quantity" className={`${cell} text-center`} />
              <button type="button" onClick={() => setLines((all) => all.filter((_, j) => j !== i))} disabled={lines.length === 1} aria-label="Remove" className="flex items-center justify-center rounded-lg text-world-muted hover:bg-world-text/[0.05] disabled:opacity-30">
                <CloseIcon className="text-[0.7rem]" />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => setLines((all) => [...all, { productId: priced[0]?.id ?? "", size: priced[0]?.sizes[0] ?? "", qty: 1 }])} className="inline-flex items-center gap-1.5 text-[0.82rem] font-medium text-house-gold-deep hover:underline">
          <PlusIcon /> Another piece
        </button>
        <span className="flex items-center gap-3">
          <span className="text-[0.9rem] tabular-nums">Total ₹ {total.toLocaleString("en-IN")}</span>
          <SubmitButton>Create order</SubmitButton>
        </span>
      </div>
      <p className="text-[0.76rem] text-world-muted">Delivered to their saved address, awaiting payment; the order opens next so you can record the payment.</p>
    </ActionForm>
  );
}
