import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";
import { getAllProfessionals } from "@/lib/cms";
import { doesMakeup, doesStyling, EVENT_KINDS, EVENT_STATUS, istDate, LOCATIONS, writeDate } from "@/lib/event-booking";
import { ago, money } from "@/lib/admin/format";
import { ActionForm, Input, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { EnquiriesIcon } from "@/components/admin/icons";
import { ButtonLink, card, EmptyState, eyebrow, StatusBadge } from "@/components/admin/ui";
import { updateEventBooking } from "./actions";

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const OPEN = ["REQUESTED", "QUOTED", "ACCEPTED", "CONFIRMED"];
const whatsapp = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
};

/**
 * Stylists and makeup artists booked for events (The Style, Beauty), as an inbox: the soonest
 * occasion first. Opening one shows the request, and the form to choose who goes, send the
 * quotation, and confirm the booking once the advance is paid.
 */
export async function EventBookings({ sp }: { sp: SP }) {
  const view = ["past", "cancelled"].includes(one(sp.view)) ? one(sp.view) : "upcoming";
  const today = istDate(0);
  const where: Prisma.EventBookingWhereInput =
    view === "cancelled" ? { status: "CANCELLED" } : view === "past" ? { status: { not: "CANCELLED" }, OR: [{ status: "COMPLETED" }, { eventDate: { lt: today } }] } : { status: { in: OPEN }, eventDate: { gte: today } };
  const [rows, upcoming, toQuote, open] = await Promise.all([
    db.eventBooking.findMany({ where, orderBy: { eventDate: view === "upcoming" ? "asc" : "desc" }, take: 100 }),
    db.eventBooking.count({ where: { status: { in: OPEN }, eventDate: { gte: today } } }),
    db.eventBooking.count({ where: { status: { in: ["REQUESTED", "ACCEPTED"] }, eventDate: { gte: today } } }),
    one(sp.open) ? db.eventBooking.findUnique({ where: { code: one(sp.open) } }) : null,
  ]);
  const link = (change: Record<string, string | null>) => {
    const q = new URLSearchParams({ tab: "events" });
    if (view !== "upcoming") q.set("view", view);
    if (open) q.set("open", open.code);
    for (const [k, v] of Object.entries(change)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    return `/admin/enquiries?${q}`;
  };
  const views = [
    { id: "upcoming", label: "Upcoming", count: upcoming },
    { id: "past", label: "Past" },
    { id: "cancelled", label: "Cancelled" },
  ];

  return (
    <div className={`${card} grid overflow-hidden lg:h-[calc(100svh-13rem)] lg:min-h-[34rem] lg:grid-cols-[minmax(19rem,25rem)_minmax(0,1fr)]`}>
      <section aria-label="Event bookings" className={`flex min-h-0 flex-col border-(--admin-line) lg:border-r ${open ? "max-lg:hidden" : ""}`}>
        <nav aria-label="Show" className="flex gap-1 overflow-x-auto border-b border-(--admin-line) px-3 py-2.5 [scrollbar-width:none]">
          {views.map((v) => {
            const on = view === v.id;
            return (
              <Link
                key={v.id}
                href={link({ view: v.id === "upcoming" ? null : v.id, open: null })}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[0.8rem] font-medium transition-colors ${on ? "bg-house-ink text-house-ivory" : "text-world-muted hover:bg-world-text/[0.05] hover:text-world-text"}`}
              >
                {v.label}
                {v.count !== undefined && <span className={`tabular-nums ${on ? "text-house-ivory/70" : "text-world-muted/70"}`}>{v.count}</span>}
              </Link>
            );
          })}
          {toQuote > 0 && <span className="ml-auto flex shrink-0 items-center px-2 text-[0.74rem] font-medium text-house-gold-deep">{toQuote} to answer</span>}
        </nav>
        {rows.length === 0 ? (
          <EmptyState compact icon={<EnquiriesIcon />} title="No bookings here" body={view === "upcoming" ? "Stylists and makeup artists booked from The Style and Beauty arrive here." : "Nothing in this view yet."} />
        ) : (
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {rows.map((b) => {
              const on = open?.id === b.id;
              const fresh = b.status === "REQUESTED" || b.status === "ACCEPTED";
              const d = new Date(`${b.eventDate}T12:00:00+05:30`);
              return (
                <li key={b.id} className="border-b border-(--admin-line) last:border-0">
                  <Link href={link({ open: b.code })} scroll={false} aria-current={on ? "true" : undefined} className={`relative flex gap-3 px-4 py-3.5 transition-colors ${on ? "bg-house-gold/[0.09]" : "hover:bg-house-ivory"}`}>
                    {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-house-gold-deep" />}
                    <span className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-world-text/[0.05] py-1.5 text-world-text">
                      <span className="text-[0.66rem] uppercase text-world-muted">{d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", month: "short" })}</span>
                      <span className="font-display text-[1.2rem] leading-none">{d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric" })}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className={`min-w-0 flex-1 truncate text-[0.9rem] ${fresh ? "font-semibold" : ""}`}>{b.name}</span>
                        <span className="shrink-0 text-[0.72rem] text-world-muted">{b.city}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[0.82rem] text-world-muted">
                        {EVENT_KINDS[b.kind as keyof typeof EVENT_KINDS]?.label ?? b.kind} · {b.event}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <StatusBadge map={EVENT_STATUS} value={b.status} />
                        <span className="text-[0.7rem] text-world-muted">asked {ago(b.createdAt)}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Booking" className={`min-h-0 overflow-y-auto ${open ? "" : "max-lg:hidden"}`}>
        {!open ? (
          <div className="flex h-full flex-col items-center justify-center px-8 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-house-gold/12 text-[1.5rem] text-house-gold-deep">
              <EnquiriesIcon />
            </span>
            <p className="mt-4 font-display text-[1.5rem] font-light">Choose a booking</p>
            <p className="mt-1 max-w-xs text-[0.86rem] text-world-muted">{toQuote ? `${toQuote} waiting for a quotation or confirmation.` : "Nothing waiting."}</p>
          </div>
        ) : (
          <Detail b={open} back={link({ open: null })} />
        )}
      </section>
    </div>
  );
}

async function Detail({ b, back }: { b: NonNullable<Awaited<ReturnType<typeof db.eventBooking.findUnique>>>; back: string }) {
  const people = await getAllProfessionals();
  const facts = [
    ["Booking", EVENT_KINDS[b.kind as keyof typeof EVENT_KINDS]?.label ?? b.kind],
    ["Occasion", b.event],
    ["Date", writeDate(b.eventDate)],
    ["City", b.city],
    ["Where", LOCATIONS.find((l) => l.id === b.location)?.label ?? b.location],
    ["Budget", b.budget ?? "—"],
    ["Phone", b.phone],
    ["Quotation", b.quote != null ? money(b.quote) : "—"],
    ["Accepted", b.acceptedAt ? b.acceptedAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"],
  ];
  return (
    <article key={b.id} className="mx-auto flex max-w-[46rem] flex-col gap-7 px-5 py-6 md:px-8 md:py-7">
      <Link href={back} scroll={false} className="inline-flex items-center gap-1 text-[0.8rem] font-medium text-world-muted hover:text-world-text lg:hidden">
        ‹ All bookings
      </Link>
      <header className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[1.6rem] font-light leading-tight">{b.name}</h2>
          <p className="mt-1 text-[0.86rem] text-world-muted">{b.email}</p>
        </div>
        <StatusBadge map={EVENT_STATUS} value={b.status} />
      </header>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/the-style/bookings/${b.code}`} external small>
          Open the customer&rsquo;s page
        </ButtonLink>
        <ButtonLink href={`mailto:${b.email}?subject=${encodeURIComponent(`Your ${b.event.toLowerCase()} with Akshéon`)}`} external small>
          Email {b.name.split(" ")[0]}
        </ButtonLink>
        <ButtonLink href={whatsapp(b.phone)} external small>
          WhatsApp
        </ButtonLink>
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border border-(--admin-line) bg-(--admin-line) sm:grid-cols-3">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0 bg-house-white px-4 py-3">
            <dt className="text-[0.72rem] text-world-muted">{k}</dt>
            <dd className="mt-0.5 text-[0.88rem] font-medium text-world-text">{v}</dd>
          </div>
        ))}
      </dl>
      {(b.brief || b.address) && (
        <div>
          <p className={`${eyebrow} mb-2`}>Their request</p>
          {b.address && <p className="text-[0.92rem]">Address: {b.address}</p>}
          {b.brief && <p className="mt-2 whitespace-pre-line text-[0.95rem] leading-[1.7]">{b.brief}</p>}
        </div>
      )}

      <ActionForm action={updateEventBooking} className="flex flex-col gap-5 rounded-[14px] border border-(--admin-line) bg-(--admin-canvas)/35 p-4 md:p-5">
        <input type="hidden" name="id" value={b.id} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Select label="Status" name="status" defaultValue={b.status} options={Object.entries(EVENT_STATUS).map(([k, v]) => [k, v.label] as const)} hint="Sending a quotation sets it to “Quotation sent”. Confirm once the advance is paid." />
          {b.kind !== "MAKEUP" && <Select label="Stylist" name="stylistSlug" defaultValue={b.stylistSlug ?? ""} placeholder="Not yet chosen" options={people.filter(doesStyling).map((p) => [p.slug, p.name] as const)} />}
          {b.kind !== "STYLIST" && <Select label="Makeup artist" name="artistSlug" defaultValue={b.artistSlug ?? ""} placeholder="Not yet chosen" options={people.filter(doesMakeup).map((p) => [p.slug, p.name] as const)} />}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label="Quotation (₹)" name="quote" type="number" min={0} step={100} defaultValue={b.quote ?? ""} hint="The full fee: base, city, travel and occasion." />
          <Input label="Advance to confirm (₹)" name="advance" type="number" min={0} step={100} defaultValue={b.advance ?? ""} hint="Paid to hold the date." />
        </div>
        <Textarea label="A note with the quotation" name="quoteNote" rows={2} defaultValue={b.quoteNote ?? ""} placeholder="What it includes: hours, looks, travel, a trial" hint="The customer reads this with the price." />
        <Textarea label="Notes for the team" name="notes" rows={3} defaultValue={b.notes ?? ""} hint="Only the team sees these." />
        <div className="flex justify-end">
          <SubmitButton>Save</SubmitButton>
        </div>
      </ActionForm>
    </article>
  );
}
