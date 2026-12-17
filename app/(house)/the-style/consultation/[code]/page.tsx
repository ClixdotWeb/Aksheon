import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/lib/db";
import { getProduct } from "@/lib/commerce";
import { getAllProfessionals } from "@/lib/cms";
import { CONSULTATION_MODES, CONSULTATION_STATUS, googleCalendarUrl, TIME_ZONES, writeSlot, type ConsultationStatus } from "@/lib/consultation";
import { ProductCard } from "@/components/commerce/ProductCard";
import { profileHref } from "@/components/booking/StylistCard";
import type { Product } from "@/lib/types";

// Private to whoever holds the link: never listed, never prefetched ahead.
export const instant = false;
export const metadata: Metadata = { title: "Your Consultation", robots: { index: false, follow: false } };

// A booked online consultation (CLAUDE.md §6.1): steps 4 to 7 of the journey — confirmation and the
// calendar invitation, the session, the stylist's curated edit, and a follow-up. World: house.
export default function ConsultationDetailPage({ params }: PageProps<"/the-style/consultation/[code]">) {
  return (
    <section className="px-5 pb-24 pt-14 md:px-10 md:pb-32 md:pt-20">
      <Suspense fallback={<div className="mx-auto min-h-[40rem] max-w-4xl" />}>
        <Consultation params={params} />
      </Suspense>
    </section>
  );
}

const IST = "Asia/Kolkata";
const pill = "label-caps inline-flex min-h-12 items-center justify-center rounded-full px-7 text-[0.62rem] transition-colors duration-500";
const solid = `${pill} border border-world-text bg-world-text text-world-bg hover:border-world-accent hover:bg-world-accent`;
const outline = `${pill} border border-world-text/70 text-world-text hover:bg-world-text hover:text-world-bg`;

async function Consultation({ params }: { params: PageProps<"/the-style/consultation/[code]">["params"] }) {
  const { code } = await params;
  const c = await db.consultation.findUnique({ where: { code: code.slice(0, 20) } });
  if (!c) notFound();

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost"}`;
  const page = `${origin}/the-style/consultation/${c.code}`;
  const status = (c.status in CONSULTATION_STATUS ? c.status : "REQUESTED") as ConsultationStatus;
  const cancelled = status === "CANCELLED";
  const when = writeSlot(c.startsAt.toISOString(), c.timeZone);
  const ist = writeSlot(c.startsAt.toISOString(), IST);
  const zone = TIME_ZONES.find((z) => z.id === c.timeZone)?.label ?? c.timeZone.split("/").pop()!.replace(/_/g, " ");
  const mode = CONSULTATION_MODES.find((m) => m.id === c.mode);
  const stylist = c.stylistSlug ? (await getAllProfessionals()).find((p) => p.slug === c.stylistSlug) : undefined;
  const slugs: string[] = (() => {
    try {
      const v = JSON.parse(c.editSlugs ?? "[]");
      return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [];
    } catch {
      return [];
    }
  })();
  const edit = (await Promise.all(slugs.map((s) => getProduct(s)))).filter((p): p is Product => !!p);
  const held = status === "COMPLETED";
  const confirmed = status === "CONFIRMED" || held;

  // The four stages that follow the booking, each done, current or to come.
  const stage = (done: boolean, current: boolean) => (done ? "done" : current ? "current" : "next");
  const stages = [
    { id: "confirm", title: "Confirmation & calendar invitation", state: stage(confirmed, !confirmed) },
    { id: "session", title: "Your session", state: stage(held, confirmed) },
    { id: "edit", title: "Your curated edit", state: stage(edit.length > 0, held && !edit.length) },
    { id: "follow", title: "A follow-up", state: stage(false, held) },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl">
      <header className="text-center">
        <p className="label-caps text-[0.66rem] text-world-accent motion-safe:animate-rise">Your consultation</p>
        <h1 className="mt-5 font-display text-[clamp(2.2rem,5vw,3.75rem)] font-light leading-[1.05] motion-safe:animate-rise motion-safe:[animation-delay:100ms]">
          {when.day}
          <br />
          <span className="italic">{when.time}</span>
        </h1>
        <p className="mt-5 text-[0.98rem] text-world-muted motion-safe:animate-rise motion-safe:[animation-delay:200ms]">
          {mode?.label} · {c.minutes} minutes · {zone}
          {c.timeZone !== IST && <> · {ist.time} in India</>}
        </p>
        <p className="mt-6 motion-safe:animate-rise motion-safe:[animation-delay:300ms]">
          <span className={`label-caps inline-flex min-h-9 items-center rounded-full border px-5 text-[0.6rem] ${cancelled ? "border-world-text/30 text-world-muted" : "border-world-accent text-world-accent"}`}>
            {CONSULTATION_STATUS[status].label}
          </span>
        </p>
      </header>

      {cancelled ? (
        <div className="mx-auto mt-16 max-w-xl border-y border-world-border py-10 text-center">
          <p className="font-display text-[1.6rem] font-light italic">This consultation has been cancelled.</p>
          <p className="mt-4 text-world-muted">If that is a surprise, or you would like another time, the house will gladly help.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/the-style/consultation" className={solid}>
              Choose another time
            </Link>
            <Link href="/contact?about=styling" className={outline}>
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
                    {String(i + 4).padStart(2, "0")} · {s.state === "done" ? "Done" : s.state === "current" ? "Now" : "To come"}
                  </p>
                  <h2 className="mt-2 font-display text-[1.45rem] font-light leading-snug">{s.title}</h2>
                </div>
              </div>

              <div className="text-[1rem] leading-relaxed text-world-muted">
                {s.id === "confirm" && (
                  <>
                    <p>
                      {confirmed
                        ? "Your consultation is confirmed. Add it to your calendar, so the time is kept."
                        : "Your request is with the house. It is confirmed within a working day, by email; you can already keep the time in your calendar."}
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <a href={googleCalendarUrl({ ...c }, page)} target="_blank" rel="noopener noreferrer" className={outline}>
                        Add to Google Calendar
                      </a>
                      <a href={`/the-style/consultation/${c.code}/invite.ics`} download className={outline}>
                        Download the invitation
                      </a>
                    </div>
                  </>
                )}

                {s.id === "session" && (
                  <>
                    {stylist && (
                      <Link href={profileHref(stylist)} className="mb-6 flex items-center gap-4 text-world-text">
                        {stylist.photo && (
                          <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-world-surface">
                            <Image src={stylist.photo.src} alt="" fill sizes="56px" className="object-cover" style={stylist.photoFocus ? { objectPosition: stylist.photoFocus } : undefined} />
                          </span>
                        )}
                        <span>
                          <span className="label-caps block text-[0.56rem] text-world-muted">Your stylist</span>
                          <span className="font-display text-[1.35rem]">{stylist.name}</span>
                        </span>
                      </Link>
                    )}
                    {held ? (
                      <p>Your session was held on {when.day}. Thank you for your time with the house.</p>
                    ) : c.mode === "VIDEO" ? (
                      c.meetingUrl ? (
                        <>
                          <p>Join a few minutes early, from a quiet room with good light.</p>
                          <a href={c.meetingUrl} target="_blank" rel="noopener noreferrer" className={`${solid} mt-6`}>
                            Join the video call
                          </a>
                        </>
                      ) : (
                        <p>Your stylist sends the video link here, and by email, before the session.</p>
                      )
                    ) : (
                      <p>Your stylist calls you{c.phone ? ` on ${c.phone}` : ""} at {when.time}. Keep your phone close, and the pieces you are thinking of within reach.</p>
                    )}
                  </>
                )}

                {s.id === "edit" &&
                  (edit.length ? (
                    <>
                      {c.editNote && <p className="max-w-xl font-display text-[1.25rem] font-light italic leading-snug text-world-text">&ldquo;{c.editNote}&rdquo;</p>}
                      <ul className={`grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 ${c.editNote ? "mt-8" : ""}`}>
                        {edit.map((p) => (
                          <li key={p.id}>
                            <ProductCard product={p} />
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p>After your session, your stylist chooses pieces for you, with notes on how to wear them. They appear here, each ready to add to your bag.</p>
                  ))}

                {s.id === "follow" && (
                  <>
                    <p>Another conversation, as your occasion comes closer: your details are kept, so it takes a moment.</p>
                    <Link href={`/the-style/consultation?followUp=${c.code}`} className={`${outline} mt-6`}>
                      Book a follow-up
                    </Link>
                  </>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {/* The brief, as given */}
      <dl className="mx-auto mt-14 grid max-w-2xl gap-x-10 sm:grid-cols-2">
        {[
          ["Occasion", c.occasion],
          ["Date of the occasion", c.eventDate ? new Date(`${c.eventDate}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : null],
          ["Budget", c.budget],
          ["Size", c.size],
          ["Name", c.name],
          ["Email", c.email],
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
        To change the time, or anything else,{" "}
        <Link href="/contact?about=styling" className="underline underline-offset-4">
          write to the house
        </Link>
        . Keep this page: it is your consultation&rsquo;s own.
      </p>
    </div>
  );
}
