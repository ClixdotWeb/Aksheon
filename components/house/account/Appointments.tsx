"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { findBooking, findBookings, type FoundBooking } from "@/app/(house)/account/actions";
import { BOOKED_KEY } from "@/components/booking/ConsultationBooking";
import { EVENT_BOOKED_KEY } from "@/components/booking/EventBookingFlow";
import { Field } from "@/components/house/ContactForm";

const solid =
  "label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-world-text bg-world-text px-10 text-world-bg transition-colors duration-500 hover:border-world-accent hover:bg-world-accent disabled:opacity-60 max-sm:w-full";
const small = "label-caps inline-flex min-h-11 items-center justify-center rounded-full px-6 text-[0.6rem] transition-colors duration-500";

const read = (key: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter((c): c is string => typeof c === "string") : [];
  } catch {
    return [];
  }
};

/**
 * The customer's appointments (CLAUDE.md §7): consultations and stylist and makeup bookings made in
 * this browser, upcoming first, each with its way in (and the call to join, once confirmed); a booking
 * made elsewhere is found by its link and email, and kept here after. World: house.
 */
export function Appointments() {
  const router = useRouter();
  const [list, setList] = useState<FoundBooking[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const codes = [...read(BOOKED_KEY), ...read(EVENT_BOOKED_KEY)];
    if (!codes.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once, from this browser
      setList([]);
      return;
    }
    findBookings(codes).then(setList, () => setList([]));
  }, []);

  const upcoming = list?.filter((b) => b.upcoming) ?? [];
  const past = list?.filter((b) => !b.upcoming) ?? [];

  return (
    <div className="mx-auto max-w-3xl">
      {list === null ? (
        <div className="min-h-[12rem]" />
      ) : list.length === 0 ? (
        <div className="border-y border-world-border py-12 text-center">
          <p className="font-display text-[1.6rem] font-light italic">No appointments in this browser yet.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/the-style/consultation" className={`${small} border border-world-text bg-world-text text-world-bg hover:border-world-accent hover:bg-world-accent`}>
              Begin a consultation
            </Link>
            <Link href="/the-style/personal-stylist" className={`${small} border border-world-text/70 text-world-text hover:bg-world-text hover:text-world-bg`}>
              Reserve a stylist
            </Link>
            <Link href="/the-style/makeup-artist" className={`${small} border border-world-text/70 text-world-text hover:bg-world-text hover:text-world-bg`}>
              Reserve a makeup artist
            </Link>
          </div>
        </div>
      ) : (
        <>
          <Group title="Upcoming" items={upcoming} empty="Nothing upcoming." />
          {past.length > 0 && <Group title="Past" items={past} />}
        </>
      )}

      <section aria-labelledby="find-booking" className="mt-20">
        <h2 id="find-booking" className="font-display text-[clamp(1.6rem,2.6vw,2.1rem)] font-light">
          Booked on another device?
        </h2>
        <p className="mt-2 text-[0.95rem] text-world-muted">Paste the link from your booking (or its code), with the email you booked with.</p>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            setError(null);
            start(async () => {
              const r = await findBooking(data);
              if (!r.ok) return setError(r.message);
              const key = r.data.href.includes("/consultation/") ? BOOKED_KEY : EVENT_BOOKED_KEY;
              try {
                localStorage.setItem(key, JSON.stringify([r.data.code, ...read(key).filter((c) => c !== r.data.code)].slice(0, 10)));
              } catch {}
              router.push(r.data.href);
            });
          }}
          className="mt-8 grid items-end gap-x-8 gap-y-8 sm:grid-cols-[1.4fr_1.2fr_auto]"
        >
          <Field id="code" label="Booking link or code" type="text" autoComplete="off" />
          <Field id="email" label="Email" type="email" autoComplete="email" />
          <button type="submit" disabled={pending} className={solid}>
            {pending ? "Finding" : "Find it"}
          </button>
        </form>
        <p role="alert" className="mt-6 min-h-6 text-[0.95rem] text-house-gold-deep">
          {error}
        </p>
      </section>
    </div>
  );
}

function Group({ title, items, empty }: { title: string; items: FoundBooking[]; empty?: string }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="label-caps text-[0.62rem] text-world-muted">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-4 border-t border-world-border pt-6 text-world-muted">{empty}</p>
      ) : (
        <ul className="mt-4 border-t border-world-border">
          {items.map((b) => (
            <li key={b.code} className="flex flex-col gap-4 border-b border-world-border py-6 sm:flex-row sm:items-center sm:justify-between">
              <Link href={b.href} className="group min-w-0">
                <span className="label-caps block text-[0.58rem] text-world-accent">
                  {b.kind} · {b.status}
                </span>
                <span className="mt-2 block font-display text-[1.5rem] font-light leading-tight decoration-1 underline-offset-4 group-hover:underline">{b.title}</span>
                <span className="mt-1 block text-[0.92rem] text-world-muted">
                  {b.when} · {b.detail}
                </span>
              </Link>
              <span className="flex shrink-0 flex-wrap gap-2">
                {b.join && (
                  <a href={b.join} target="_blank" rel="noopener noreferrer" className={`${small} border border-world-text bg-world-text text-world-bg hover:border-world-accent hover:bg-world-accent`}>
                    Join the call
                  </a>
                )}
                <Link href={b.href} className={`${small} border border-world-text/70 text-world-text hover:bg-world-text hover:text-world-bg`}>
                  View
                </Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
