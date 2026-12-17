import { Suspense } from "react";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { consultationSlots } from "@/lib/consultation";
import { ConsultationBooking, type Prefill } from "@/components/booking/ConsultationBooking";
import { BookedConsultations } from "@/components/booking/BookedConsultations";

export const metadata = {
  title: "Online Consultation",
  description: "A personal style consultation by video or phone, wherever you are: choose a time, share your occasion, and receive a curated edit from a stylist of the house.",
};

// The Style: book an online consultation (CLAUDE.md §6.1). World: house, an appointment book.
// Motion: rises. The times and any follow-up depend on the moment and the link, so they stream in.
export default function ConsultationPage({ searchParams }: PageProps<"/the-style/consultation">) {
  return (
    <section className="px-5 pb-24 pt-14 md:px-10 md:pb-32 md:pt-20">
      <header className="mx-auto max-w-3xl text-center">
        <p className="label-caps text-[0.66rem] text-world-accent motion-safe:animate-rise">Your personal style consultation, wherever you are</p>
        <h1 className="mt-5 font-display text-[clamp(2.6rem,6vw,4.75rem)] font-light leading-[1.02] motion-safe:animate-rise motion-safe:[animation-delay:100ms]">Online Consultation</h1>
        <p className="mx-auto mt-6 max-w-xl text-[1.02rem] leading-[1.75] text-world-muted motion-safe:animate-rise motion-safe:[animation-delay:200ms]">
          Forty-five minutes with a stylist of the house, by video or phone. Share your occasion, and receive an edit of pieces chosen for you.
        </p>
      </header>
      <BookedConsultations />
      <div className="mt-14 md:mt-16">
        <Suspense fallback={<div className="mx-auto min-h-[32rem] max-w-3xl" />}>
          <Booking searchParams={searchParams} />
        </Suspense>
      </div>
    </section>
  );
}

async function Booking({ searchParams }: { searchParams: PageProps<"/the-style/consultation">["searchParams"] }) {
  const sp = await searchParams;
  // The times are worked out from today, at every visit.
  await connection();
  const starts = consultationSlots();
  const taken = await db.consultation.findMany({
    where: { startsAt: { gte: new Date(starts[0]), lte: new Date(starts.at(-1)!) }, status: { in: ["REQUESTED", "CONFIRMED"] } },
    select: { startsAt: true },
  });
  const busy = new Set(taken.map((t) => t.startsAt.toISOString()));
  const slots = starts.map((start) => ({ start, taken: busy.has(start) }));

  // A follow-up: the earlier consultation's details, filled in.
  let prefill: Prefill = {};
  const from = typeof sp.followUp === "string" ? sp.followUp.slice(0, 20) : "";
  if (from) {
    const c = await db.consultation.findUnique({ where: { code: from } });
    if (c) prefill = { name: c.name, email: c.email, phone: c.phone ?? undefined, occasion: c.occasion, size: c.size ?? undefined, followUpOf: c.code };
  }
  return <ConsultationBooking key={from} slots={slots} prefill={prefill} />;
}
