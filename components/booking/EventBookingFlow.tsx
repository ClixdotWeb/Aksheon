"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { requestEventBooking } from "@/app/(house)/actions";
import { Field, field } from "@/components/house/ContactForm";
import { ProgressLine } from "@/components/booking/ProgressLine";
import { DatePicker } from "@/components/house/DatePicker";
import { CITIES, EVENT_BUDGETS, EVENTS, LOCATIONS, writeDate, type EventLocation } from "@/lib/event-booking";

/** A person who can be chosen, as much of them as the picker shows. */
export type Pick = { slug: string; name: string; photo?: { src: string; alt: string }; photoFocus?: string; work: string; experience: string; basedIn?: string };

const STEPS = ["Occasion", "Where", "Who", "Confirm"];
/** Where this browser keeps the event bookings it has made, to find them again (Account → Appointments). */
export const EVENT_BOOKED_KEY = "aksheon:event-bookings";

const chip =
  "label-caps flex min-h-11 items-center justify-center rounded-full border border-world-text/45 px-5 text-[0.62rem] text-world-text transition-colors duration-300 hover:border-world-text peer-checked:border-world-text peer-checked:bg-world-text peer-checked:text-world-bg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-world-accent";
const legend = "label-caps text-[0.62rem] text-world-muted";
const h2 = "font-display text-[clamp(1.8rem,3vw,2.4rem)] font-light leading-tight";

/**
 * Booking a stylist or a makeup artist for an occasion (CLAUDE.md §6.2, §6.4), in four steps: the
 * occasion and its date, the city and where to be dressed, who (or the house's choice, with the other
 * service added if wished), and the customer's details with a last look. The house replies with a
 * quotation. The server checks everything again. World: house.
 */
export function EventBookingFlow({
  primary,
  stylists,
  artists,
  minDate,
  maxDate,
  prefill = {},
}: {
  /** Which service this page books first */
  primary: "STYLIST" | "MAKEUP";
  stylists: Pick[];
  artists: Pick[];
  minDate: string;
  maxDate: string;
  prefill?: { with?: string; both?: boolean; event?: string };
}) {
  const router = useRouter();
  const isStylist = primary === "STYLIST";
  const mine = isStylist ? stylists : artists;
  const others = isStylist ? artists : stylists;
  const [step, setStep] = useState(0);
  const [event, setEvent] = useState<string>((EVENTS as readonly string[]).includes(prefill.event ?? "") ? prefill.event! : "");
  const [date, setDate] = useState("");
  const [city, setCity] = useState("");
  const [otherCity, setOtherCity] = useState(false);
  const [location, setLocation] = useState<EventLocation | null>(null);
  const [pro, setPro] = useState(mine.some((p) => p.slug === prefill.with) ? prefill.with! : "");
  const [both, setBoth] = useState(!!prefill.both || others.some((p) => p.slug === prefill.with));
  const [other, setOther] = useState(others.some((p) => p.slug === prefill.with) ? prefill.with! : "");
  const [budget, setBudget] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const noun = isStylist ? "stylist" : "makeup artist";
  const otherNoun = isStylist ? "makeup artist" : "stylist";
  const kind = both ? "BOTH" : primary;
  const nameOf = (list: Pick[], slug: string) => list.find((p) => p.slug === slug)?.name ?? "The house’s choice";

  const next = () => {
    const problem = [
      !event ? "Please choose the occasion." : !date ? "Please choose the date." : date < minDate || date > maxDate ? "Please choose a date from a few days ahead, within the year." : null,
      city.trim().length < 2 ? "Please tell us the city." : !location ? "Please choose where you would like to be dressed." : null,
      null,
    ][step];
    if (problem) return setError(problem);
    setError(null);
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const go = (i: number) => {
    setError(null);
    setStep(i);
  };

  return (
    <form
      noValidate
      className="mx-auto max-w-3xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (step < 3) return next();
        const data = new FormData(e.currentTarget);
        data.set("kind", kind);
        data.set("event", event);
        data.set("eventDate", date);
        data.set("city", city.trim());
        data.set("location", location ?? "");
        data.set("stylist", isStylist ? pro : both ? other : "");
        data.set("artist", isStylist ? (both ? other : "") : pro);
        data.set("budget", budget);
        setError(null);
        start(async () => {
          const r = await requestEventBooking(data);
          if (!r.ok) {
            setError(r.message);
            const back = { event: 0, eventDate: 0, city: 1, location: 1, pro: 2 }[("field" in r && r.field) || ""] as number | undefined;
            if (back !== undefined) setStep(back);
            return;
          }
          const code = String(r.data?.code ?? "");
          try {
            const kept: string[] = JSON.parse(localStorage.getItem(EVENT_BOOKED_KEY) ?? "[]");
            localStorage.setItem(EVENT_BOOKED_KEY, JSON.stringify([code, ...kept.filter((c) => c !== code)].slice(0, 10)));
          } catch {}
          router.push(`/the-style/bookings/${code}`);
        });
      }}
    >
      <ProgressLine steps={STEPS} current={step} onStep={go} />

      {/* The fields of every step stay in the form (hidden), so nothing typed is lost going back */}
      <div className="mt-14 min-h-[24rem]">
        {/* ── 1. Occasion ── */}
        <section hidden={step !== 0} aria-labelledby="e-occasion" className={step === 0 ? "flex flex-col gap-10" : "hidden"}>
          <h2 id="e-occasion" className={h2}>
            What is the occasion?
          </h2>
          <fieldset>
            <legend className={legend}>The occasion</legend>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {EVENTS.map((o) => (
                <label key={o} className="cursor-pointer">
                  <input type="radio" name="event-choice" checked={event === o} onChange={() => (setEvent(o), setError(null))} className="peer sr-only" />
                  <span className={chip}>{o}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="max-w-xs">
            <label htmlFor="e-date" className={`${legend} block`}>
              The date
            </label>
            <DatePicker id="e-date" label="The date" min={minDate} max={maxDate} value={date} onChange={(v) => (setDate(v), setError(null))} />
            <p className="mt-2 text-[0.85rem] text-world-muted">From a few days ahead, so your {noun} has time to prepare.</p>
          </div>
        </section>

        {/* ── 2. Where ── */}
        <section hidden={step !== 1} aria-labelledby="e-where" className={step === 1 ? "flex flex-col gap-10" : "hidden"}>
          <h2 id="e-where" className={h2}>
            Where shall we meet you?
          </h2>
          <fieldset>
            <legend className={legend}>The city</legend>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {CITIES.map((c) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" name="city-choice" checked={!otherCity && city === c} onChange={() => (setCity(c), setOtherCity(false), setError(null))} className="peer sr-only" />
                  <span className={chip}>{c}</span>
                </label>
              ))}
              <label className="cursor-pointer">
                <input type="radio" name="city-choice" checked={otherCity} onChange={() => (setOtherCity(true), setCity(""), setError(null))} className="peer sr-only" />
                <span className={chip}>Another city</span>
              </label>
            </div>
            {otherCity && (
              <div className="mt-6 max-w-sm">
                <label htmlFor="e-city" className="sr-only">
                  Your city
                </label>
                <input id="e-city" type="text" autoComplete="address-level2" placeholder="Your city" value={city} onChange={(e) => (setCity(e.target.value), setError(null))} className={field} autoFocus />
              </div>
            )}
          </fieldset>
          <fieldset>
            <legend className={legend}>Where you would like to be dressed</legend>
            <div role="radiogroup" aria-label="Where" className="mt-4 grid gap-3 sm:grid-cols-2">
              {LOCATIONS.map((l) => {
                const on = location === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => (setLocation(l.id), setError(null))}
                    className={`flex flex-col items-start gap-2 border p-6 text-left transition-colors duration-300 ${on ? "border-world-text bg-world-text text-world-bg" : "border-world-text/25 hover:border-world-text"}`}
                  >
                    <span aria-hidden className={`size-[9px] rotate-45 border ${on ? "border-world-bg bg-world-bg" : "border-world-accent"}`} />
                    <span className="font-display text-[1.5rem] font-light leading-tight">{l.label}</span>
                    <span className={`text-[0.92rem] leading-relaxed ${on ? "text-world-bg/80" : "text-world-muted"}`}>{l.line}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div>
            <label htmlFor="address" className={`${legend} block`}>
              Address or venue <span className="[letter-spacing:0.12em]">(optional)</span>
            </label>
            <input id="address" name="address" type="text" autoComplete="street-address" placeholder="Can be shared later" className={field} />
          </div>
        </section>

        {/* ── 3. Who ── */}
        <section hidden={step !== 2} aria-labelledby="e-who" className={step === 2 ? "flex flex-col gap-10" : "hidden"}>
          <div>
            <h2 id="e-who" className={h2}>
              Choose your {noun}
            </h2>
            <p className="mt-3 text-[0.95rem] text-world-muted">Or let the house choose, from who is free on your date in {city.trim() || "your city"}.</p>
          </div>
          <People list={mine} value={pro} onChange={setPro} label={`Your ${noun}`} />

          <div className="border-t border-world-border pt-8">
            <label className="flex cursor-pointer items-start gap-4">
              <input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--world-text)]" />
              <span>
                <span className="font-display text-[1.45rem] font-light leading-tight">Add a {otherNoun} for the same day</span>
                <span className="mt-1 block text-[0.92rem] text-world-muted">One appointment for the whole look, working from the same pieces.</span>
              </span>
            </label>
            {both && (
              <div className="mt-8">
                <People list={others} value={other} onChange={setOther} label={`Your ${otherNoun}`} />
              </div>
            )}
          </div>
        </section>

        {/* ── 4. Confirm ── */}
        <section hidden={step !== 3} aria-labelledby="e-confirm" className={step === 3 ? "flex flex-col gap-10" : "hidden"}>
          <h2 id="e-confirm" className={h2}>
            Your details
          </h2>
          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
            <Field id="name" label="Name" type="text" autoComplete="name" />
            <Field id="email" label="Email" type="email" autoComplete="email" />
            <Field id="phone" label="Phone or WhatsApp" type="tel" autoComplete="tel" />
          </div>
          <fieldset>
            <legend className={legend}>
              Budget <span className="[letter-spacing:0.12em]">(optional)</span>
            </legend>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {EVENT_BUDGETS.map((b) => (
                <label key={b} className="cursor-pointer">
                  <input type="radio" name="budget-choice" checked={budget === b} onChange={() => setBudget(b)} className="peer sr-only" />
                  <span className={`${chip} !tracking-[0.12em]`}>{b}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="brief" className={`${legend} block`}>
              Tell us about the look <span className="[letter-spacing:0.12em]">(optional)</span>
            </label>
            <textarea id="brief" name="brief" rows={3} placeholder="The pieces you will wear, the hours of the event, how many looks, anything we should know" className={`${field} resize-y py-3 leading-relaxed`} />
          </div>

          <dl className="border-y border-world-border">
            {[
              ["Occasion", event ? `${event}${date ? `, ${writeDate(date)}` : ""}` : "—"],
              ["Where", [LOCATIONS.find((l) => l.id === location)?.label, city.trim()].filter(Boolean).join(", ") || "—"],
              [isStylist ? "Stylist" : "Makeup artist", nameOf(mine, pro)],
              ...(both ? [[isStylist ? "Makeup artist" : "Stylist", nameOf(others, other)]] : []),
              ["Fee", "A quotation from the house, for your city and occasion"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-6 border-t border-world-border py-4 first:border-t-0">
                <dt className={legend}>{k}</dt>
                <dd className="text-right text-world-text">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="-mt-4 text-[0.9rem] leading-relaxed text-world-muted">
            Nothing is paid now. Within a working day the house confirms who is free on your date and sends a quotation. Your date is held once you accept it and pay the advance.
          </p>
        </section>
      </div>

      <p role="alert" className="mt-8 min-h-6 text-[0.95rem] text-house-gold-deep">
        {error}
      </p>

      <div className="mt-4 flex flex-col-reverse items-center gap-4 border-t border-world-border pt-8 sm:flex-row sm:justify-between">
        {step > 0 ? (
          <button type="button" onClick={() => go(step - 1)} className="nav-link min-h-11 text-[0.7rem]">
            Back
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={pending}
          className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-world-text bg-world-text px-10 text-world-bg transition-colors duration-500 hover:border-world-accent hover:bg-world-accent disabled:opacity-60 max-sm:w-full"
        >
          {step < 3 ? "Continue" : pending ? "Sending" : "Request a quotation"}
        </button>
      </div>
    </form>
  );
}

/** The people to choose from: the house's choice first, then each with portrait, name and work. */
function People({ list, value, onChange, label }: { list: Pick[]; value: string; onChange: (slug: string) => void; label: string }) {
  const card = (on: boolean) => `flex h-full w-full items-center gap-4 border p-4 text-left transition-colors duration-300 ${on ? "border-world-text bg-world-text text-world-bg" : "border-world-text/25 hover:border-world-text"}`;
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-3 sm:grid-cols-2">
      <button type="button" role="radio" aria-checked={value === ""} onClick={() => onChange("")} className={card(value === "")}>
        <span aria-hidden className={`flex size-16 shrink-0 items-center justify-center rounded-full border ${value === "" ? "border-world-bg/40" : "border-world-accent/50"}`}>
          <span className={`size-2.5 rotate-45 ${value === "" ? "bg-world-bg" : "bg-world-accent"}`} />
        </span>
        <span>
          <span className="block font-display text-[1.35rem] font-light leading-tight">The house chooses</span>
          <span className={`mt-1 block text-[0.86rem] ${value === "" ? "text-world-bg/75" : "text-world-muted"}`}>Matched to your occasion, city and date</span>
        </span>
      </button>
      {list.map((p) => {
        const on = value === p.slug;
        return (
          <button key={p.slug} type="button" role="radio" aria-checked={on} onClick={() => onChange(p.slug)} className={card(on)}>
            <span className="relative size-16 shrink-0 overflow-hidden rounded-full bg-world-surface">
              {p.photo && <Image src={p.photo.src} alt="" fill sizes="64px" className="object-cover object-[50%_25%]" style={p.photoFocus ? { objectPosition: p.photoFocus } : undefined} />}
            </span>
            <span className="min-w-0">
              <span className="block font-display text-[1.35rem] font-light leading-tight">{p.name}</span>
              <span className={`mt-1 block text-[0.86rem] ${on ? "text-world-bg/75" : "text-world-muted"}`}>
                {p.work} · {p.experience}
              </span>
              {p.basedIn && <span className={`block text-[0.8rem] ${on ? "text-world-bg/65" : "text-world-muted"}`}>{p.basedIn}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
