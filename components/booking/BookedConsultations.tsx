"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BOOKED_KEY } from "./ConsultationBooking";

/** Consultations booked in this browser: a way back to each, above the booking form. */
export function BookedConsultations() {
  const [codes, setCodes] = useState<string[]>([]);
  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.getItem(BOOKED_KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once, from this browser
      if (Array.isArray(kept)) setCodes(kept.filter((c): c is string => typeof c === "string").slice(0, 3));
    } catch {}
  }, []);
  if (!codes.length) return null;
  return (
    <p className="mx-auto mt-8 flex max-w-3xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[0.92rem] text-world-muted">
      <span>{codes.length === 1 ? "You have a consultation booked." : "Your consultations:"}</span>
      {codes.map((c, i) => (
        <Link key={c} href={`/the-style/consultation/${c}`} className="nav-link text-[0.66rem]">
          {codes.length === 1 ? "View it" : `Consultation ${i + 1}`}
        </Link>
      ))}
    </p>
  );
}
