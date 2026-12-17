import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { getAllProfessionals } from "@/lib/cms";
import { formatINR } from "@/lib/format";
import { EVENT_KINDS, EVENT_STATUS, LOCATIONS, writeDate, type EventKind, type EventStatus } from "@/lib/event-booking";
import { profileHref } from "@/components/booking/StylistCard";
import { AcceptQuotation } from "@/components/booking/AcceptQuotation";
import type { Professional } from "@/lib/types";

// Private to whoever holds the link: never listed, never prefetched ahead.
export const instant = false;
export const metadata: Metadata = { title: "Your Booking", robots: { index: false, follow: false } };

// A stylist or makeup artist booked for an event (CLAUDE.md §6.2, §6.4): the request, the house's
// quotation (accepted here), the confirmation once the advance is paid, and the day. World: house.
export default function EventBookingDetailPage({ params }: PageProps<"/the-style/bookings/[code]">) {
  return (
    <section className="px-5 pb-24 pt-14 md:px-10 md:pb-32 md:pt-20">
      <Suspense fallback={<div className="mx-auto min-h-[40rem] max-w-4xl" />}>
        <Booking params={params} />
      </Suspense>
    </section>
  );
}

const pill = "label-caps inline-flex min-h-12 items-center justify-center rounded-full px-7 text-[0.62rem] transition-colors duration-500";
const solid = `${pill} border border-world-text bg-world-text text-world-bg hover:border-world-accent hover:bg-world-accent`;
const outline = `${pill} border border-world-text/70 text-world-text hover:bg-world-text hover:text-world-bg`;
const ORDER: EventStatus[] = ["REQUESTED", "QUOTED", "ACCEPTED", "CONFIRMED", "COMPLETED"];

async function Booking({ params }: { params: PageProps<"/the-style/bookings/[code]">["params"] }) {
  const { code } = await params;
  const b = await db.eventBooking.findUnique({ where: { code: code.slice(0, 20) } });
  if (!b) notFound();

  const status = (b.status in EVENT_STATUS ? b.status : "REQUESTED") as EventStatus;
  const kind = (b.kind in EVENT_KINDS ? b.kind : "STYLIST") as EventKind;
  const at = ORDER.indexOf(status);
  const reached = (s: EventStatus) => at >= ORDER.indexOf(s);
  const people = await getAllProfessionals();
  const team = [b.stylistSlug, b.artistSlug].map((s) => people.find((p) => p.slug === s)).filter((p): p is Professional => !!p);
  const place = LOCATIONS.find((l) => l.id === b.location)?.label ?? b.location;
  const about = kind === "MAKEUP" ? "makeup" : "styling";

  const stage = (done: boolean, current: boolean) => (done ? "done" : current ? "current" : "next");
  const stages = [
    { id: "request", title: "Your request", state: "done" },
    { id: "quote", title: "The quotation", state: stage(reached("ACCEPTED"), status === "REQUESTED" || status === "QUOTED") },
    { id: "confirm", title: "Confirmation & advance", state: stage(reached("CONFIRMED"), status === "ACCEPTED") },
    { id: "day", title: "The day", state: stage(status === "COMPLETED", status === "CONFIRMED") },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl">
      <header className="text-center">
        <p className="label-caps text-[0.66rem] text-world-accent motion-safe:animate-rise">Your {EVENT_KINDS[kind].noun}</p>
        <h1 className="mt-5 font-display text-[clamp(2.2rem,5vw,3.75rem)] font-light leading-[1.05] motion-safe:animate-rise motion-safe:[animation-delay:100ms]">
          {b.event}
          <br />
          <span className="italic">{writeDate(b.eventDate)}</span>
        </h1>
        <p className="mt-5 text-[0.98rem] text-world-muted motion-safe:animate-rise motion-safe:[animation-delay:200ms]">
          {place} · {b.city}
        </p>
        <p className="mt-6 motion-safe:animate-rise motion-safe:[animation-delay:300ms]">
          <span className={`label-caps inline-flex min-h-9 items-center rounded-full border px-5 text-[0.6rem] ${status === "CANCELLED" ? "border-world-text/30 text-world-muted" : "border-world-accent text-world-accent"}`}>
            {EVENT_STATUS[status].label}
          </span>
        </p>
      </header>

      {status === "CANCELLED" ? (
        <div className="mx-auto mt-16 max-w-xl border-y border-world-border py-10 text-center">
          <p className="font-display text-[1.6rem] font-light italic">This booking has been cancelled.</p>
          <p className="mt-4 text-world-muted">If that is a surprise, or you would like another date, the house will gladly help.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={kind === "MAKEUP" ? "/the-style/makeup-artist" : "/the-style/personal-stylist"} className={solid}>
              Book again
            </Link>
            <Link href={`/contact?about=${about}`} className={outline}>
              Contact the house
            </Link>
          </div>
        </div>
      ) : (
        <ol className="mt-16 border-t border-world-border md:mt-20">
          {stages.map((s, i) => (
            <li key={s.id} className="grid gap-x-10 gap-y-5 border-b border-world-border py-10 md:grid-cols-[13rem_minmax(0,1fr)] md:py-12">
              <div className="flex items-start gap-4">
                <span
                  aria-hidden
                  className={`mt-1.5 size-[10px] shrink-0 rotate-45 border ${s.state === "done" ? "border-world-accent bg-world-accent" : s.state === "current" ? "border-world-accent bg-world-bg ring-4 ring-world-accent/15" : "border-world-text/30"}`}
                />
                <div>
                  <p className="label-caps text-[0.58rem] text-world-muted">
                    {String(i + 1).padStart(2, "0")} · {s.state === "done" ? "Done" : s.state === "current" ? "Now" : "To come"}
                  </p>
                  <h2 className="mt-2 font-display text-[1.45rem] font-light leading-snug">{s.title}</h2>
                </div>
              </div>

              <div className="text-[1rem] leading-relaxed text-world-muted">
                {s.id === "request" && (
                  <>
                    <p>Received on {b.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long" })}. The house checks who is free on your date, in {b.city}.</p>
                    {team.length > 0 && (
                      <ul className="mt-6 flex flex-wrap gap-6">
                        {team.map((p) => (
                          <li key={p.slug}>
                            <Link href={profileHref(p)} className="flex items-center gap-4 text-world-text">
                              {p.photo && (
                                <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-world-surface">
                                  <Image src={p.photo.src} alt="" fill sizes="56px" className="object-cover" style={p.photoFocus ? { objectPosition: p.photoFocus } : undefined} />
                                </span>
                              )}
                              <span>
                                <span className="label-caps block text-[0.56rem] text-world-muted">{p.slug === b.artistSlug ? "Makeup" : "Styling"}</span>
                                <span className="font-display text-[1.35rem]">{p.name}</span>
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}

                {s.id === "quote" &&
                  (b.quote == null ? (
                    <p>Your quotation arrives here, and by email, within a working day: priced for your city, where you are dressed, and the occasion.</p>
                  ) : (
                    <>
                      <p className="font-display text-[2rem] font-light leading-none text-world-text">{formatINR(b.quote)}</p>
                      {b.advance != null && <p className="mt-3">An advance of {formatINR(b.advance)} holds your date; the rest is settled on the day.</p>}
                      {b.quoteNote && <p className="mt-4 max-w-xl font-display text-[1.2rem] font-light italic leading-snug text-world-text">&ldquo;{b.quoteNote}&rdquo;</p>}
                      {status === "QUOTED" ? (
                        <AcceptQuotation code={b.code} className={solid} />
                      ) : (
                        <p className="mt-4">Accepted{b.acceptedAt ? ` on ${b.acceptedAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long" })}` : ""}.</p>
                      )}
                    </>
                  ))}

                {s.id === "confirm" &&
                  (reached("CONFIRMED") ? (
                    <p>Your booking is confirmed and your date is held. Your {EVENT_KINDS[kind].noun} will be in touch before the day.</p>
                  ) : status === "ACCEPTED" ? (
                    <p>The house sends a payment link for the advance, by email and WhatsApp to {b.phone}. Your booking is confirmed once it is paid.</p>
                  ) : (
                    <p>Once you accept the quotation, an advance holds your date.</p>
                  ))}

                {s.id === "day" &&
                  (status === "COMPLETED" ? (
                    <>
                      <p>Thank you for your occasion with the house.</p>
                      <Link href="/the-style/consultation" className={`${outline} mt-6`}>
                        Book a consultation
                      </Link>
                    </>
                  ) : (
                    <p>
                      Your {EVENT_KINDS[kind].noun} arrives {place.toLowerCase()}
                      {b.address ? `, ${b.address}` : ""}, with time to dress you before you leave.
                    </p>
                  ))}
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* The request, as given */}
      <dl className="mx-auto mt-14 grid max-w-2xl gap-x-10 sm:grid-cols-2">
        {[
          ["Booking", EVENT_KINDS[kind].label],
          ["Budget", b.budget],
          ["Name", b.name],
          ["Email", b.email],
          ["Phone", b.phone],
          ["Address", b.address],
        ]
          .filter((r): r is [string, string] => !!r[1])
          .map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-6 border-b border-world-border py-3.5">
              <dt className="label-caps text-[0.58rem] text-world-muted">{k}</dt>
              <dd className="text-right text-[0.95rem] text-world-text">{v}</dd>
            </div>
          ))}
      </dl>
      <p className="mt-10 text-center text-[0.9rem] text-world-muted">
        To change the date, or anything else,{" "}
        <Link href={`/contact?about=${about}`} className="underline underline-offset-4">
          write to the house
        </Link>
        . Keep this page: it is your booking&rsquo;s own.
      </p>
    </div>
  );
}
