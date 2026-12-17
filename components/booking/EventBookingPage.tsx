import { Suspense } from "react";
import { connection } from "next/server";
import { getAllProfessionals } from "@/lib/cms";
import { doesMakeup, doesStyling, EARLIEST_DAYS, istDate, LATEST_DAYS } from "@/lib/event-booking";
import { EventBookingFlow, type Pick } from "@/components/booking/EventBookingFlow";
import { BookedEvents } from "@/components/booking/BookedEvents";
import type { Professional } from "@/lib/types";

type SP = Record<string, string | string[] | undefined>;

const pick = (p: Professional): Pick => ({
  slug: p.slug,
  name: p.name,
  photo: p.photo ? { src: p.photo.src, alt: p.photo.alt } : undefined,
  photoFocus: p.photoFocus,
  work: p.specialisations.join(" & "),
  experience: p.experience ?? `${p.experienceYears} years`,
  basedIn: p.basedIn,
});

/**
 * A page that books a stylist (The Style) or a makeup artist (Beauty) for an occasion: the heading,
 * any bookings already made in this browser, and the four-step request (CLAUDE.md §6.2, §6.4).
 * World: house, an appointment book. Motion: rises.
 */
export function EventBookingPage({ primary, eyebrow, title, intro, searchParams }: { primary: "STYLIST" | "MAKEUP"; eyebrow: string; title: string; intro: string; searchParams: Promise<SP> }) {
  return (
    <section className="px-5 pb-24 pt-14 md:px-10 md:pb-32 md:pt-20">
      <header className="mx-auto max-w-3xl text-center">
        <p className="label-caps text-[0.66rem] text-world-accent motion-safe:animate-rise">{eyebrow}</p>
        <h1 className="mt-5 font-display text-[clamp(2.6rem,6vw,4.75rem)] font-light leading-[1.02] motion-safe:animate-rise motion-safe:[animation-delay:100ms]">{title}</h1>
        <p className="mx-auto mt-6 max-w-xl text-[1.02rem] leading-[1.75] text-world-muted motion-safe:animate-rise motion-safe:[animation-delay:200ms]">{intro}</p>
      </header>
      <BookedEvents />
      <div className="mt-14 md:mt-16">
        <Suspense fallback={<div className="mx-auto min-h-[32rem] max-w-3xl" />}>
          <Flow primary={primary} searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

async function Flow({ primary, searchParams }: { primary: "STYLIST" | "MAKEUP"; searchParams: Promise<SP> }) {
  const sp = await searchParams;
  // The dates open for booking are worked out from today, at every visit.
  await connection();
  const people = await getAllProfessionals();
  const one = (v: SP[string]) => (typeof v === "string" ? v.slice(0, 80) : undefined);
  return (
    <EventBookingFlow
      key={`${one(sp.with)}-${one(sp.both)}-${one(sp.event)}`}
      primary={primary}
      stylists={people.filter(doesStyling).map(pick)}
      artists={people.filter(doesMakeup).map(pick)}
      minDate={istDate(EARLIEST_DAYS)}
      maxDate={istDate(LATEST_DAYS)}
      prefill={{ with: one(sp.with), both: one(sp.both) === "1", event: one(sp.event) }}
    />
  );
}
