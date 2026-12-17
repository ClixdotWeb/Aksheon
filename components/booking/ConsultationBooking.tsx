"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { bookConsultation } from "@/app/(house)/actions";
import { Field, field } from "@/components/house/ContactForm";
import { ProgressLine } from "@/components/booking/ProgressLine";
import { BUDGETS, CONSULTATION_MODES, indiaZone, OCCASIONS, SESSION_MINUTES, SIZES, TIME_ZONES, writeSlot, type ConsultationMode } from "@/lib/consultation";

export type SlotOffer = { start: string; taken: boolean };
export type Prefill = { name?: string; email?: string; phone?: string; occasion?: string; size?: string; followUpOf?: string };

const STEPS = ["Your time", "The call", "Your brief", "Confirm"];
const IST = "Asia/Kolkata";
/** Where this browser keeps the consultations it has booked, to find them again. */
export const BOOKED_KEY = "aksheon:consultations";

const chip =
  "label-caps flex min-h-11 items-center justify-center rounded-full border border-world-text/45 px-5 text-[0.62rem] text-world-text transition-colors duration-300 hover:border-world-text peer-checked:border-world-text peer-checked:bg-world-text peer-checked:text-world-bg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-world-accent";
const legend = "label-caps text-[0.62rem] text-world-muted";

/**
 * Booking an online consultation (CLAUDE.md §6.1), in four steps: a time (shown in the visitor's
 * time zone, IST by default), video or phone, the brief, and the visitor's details with a last look
 * before booking. The server checks it all again and keeps the slot. World: house.
 */
export function ConsultationBooking({ slots, prefill = {} }: { slots: SlotOffer[]; prefill?: Prefill }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [tz, setTz] = useState(IST);
  const [zones, setZones] = useState<{ id: string; label: string }[]>([...TIME_ZONES]);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [mode, setMode] = useState<ConsultationMode | null>(null);
  const [occasion, setOccasion] = useState(prefill.occasion ?? "");
  const [budget, setBudget] = useState("");
  const [size, setSize] = useState(prefill.size ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // The visitor's own time zone, offered first when it is not India's.
  useEffect(() => {
    const own = indiaZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
    if (!own || own === IST) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once, from the browser
    setZones((z) => (z.some((x) => x.id === own) ? z : [{ id: own, label: `${own.split("/").pop()!.replace(/_/g, " ")} (your time)` }, ...z]));
    setTz(own);
  }, []);

  // The days, in the chosen time zone, each with its times.
  const days = useMemo(() => {
    const by = new Map<string, { key: string; label: Date; times: (SlotOffer & { time: string; ist: string })[] }>();
    for (const s of slots) {
      const w = writeSlot(s.start, tz);
      if (!by.has(w.key)) by.set(w.key, { key: w.key, label: new Date(s.start), times: [] });
      by.get(w.key)!.times.push({ ...s, time: w.time, ist: writeSlot(s.start, IST).time });
    }
    return [...by.values()];
  }, [slots, tz]);
  const shown = days.find((d) => d.key === day) ?? days.find((d) => d.times.some((t) => !t.taken)) ?? days[0];
  const dayParts = (at: Date) => {
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { timeZone: tz, ...o }).format(at);
    return { weekday: f({ weekday: "short" }), date: f({ day: "numeric" }), month: f({ month: "short" }) };
  };

  const next = () => {
    const problem = [!slot && "Please choose a time.", !mode && "Please choose a video or a phone call.", !occasion && "Please tell us the occasion."][step];
    if (problem) return setError(problem);
    setError(null);
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const go = (i: number) => {
    setError(null);
    setStep(i);
  };

  const when = slot ? writeSlot(slot, tz) : null;

  return (
    <form
      noValidate
      className="mx-auto max-w-3xl"
      onSubmit={(e) => {
        e.preventDefault();
        if (step < 3) return next();
        const data = new FormData(e.currentTarget);
        data.set("slot", slot ?? "");
        data.set("mode", mode ?? "");
        data.set("timeZone", tz);
        data.set("occasion", occasion);
        data.set("budget", budget);
        data.set("size", size);
        if (prefill.followUpOf) data.set("followUpOf", prefill.followUpOf);
        setError(null);
        start(async () => {
          const r = await bookConsultation(data);
          if (!r.ok) {
            setError(r.message);
            // A time taken meanwhile: back to the times.
            if ("field" in r && r.field === "slot") setStep(0);
            return;
          }
          const code = String(r.data?.code ?? "");
          try {
            const kept: string[] = JSON.parse(localStorage.getItem(BOOKED_KEY) ?? "[]");
            localStorage.setItem(BOOKED_KEY, JSON.stringify([code, ...kept.filter((c) => c !== code)].slice(0, 10)));
          } catch {}
          router.push(`/the-style/consultation/${code}`);
        });
      }}
    >
      <ProgressLine steps={STEPS} current={step} onStep={go} />

      {/* The fields of every step stay in the form (hidden), so nothing typed is lost going back */}
      <div className="mt-14 min-h-[24rem]">
        {/* ── 1. Your time ── */}
        <section hidden={step !== 0} aria-labelledby="c-time">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 id="c-time" className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-light leading-tight">
              Choose a time
            </h2>
            <label className="flex flex-col gap-1">
              <span className={legend}>Your time zone</span>
              <select value={tz} onChange={(e) => setTz(e.target.value)} className={`${field} min-w-[13rem] cursor-pointer pr-6`}>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-3 text-[0.95rem] text-world-muted">
            {SESSION_MINUTES} minutes with a stylist of the house. Times are shown in {zones.find((z) => z.id === tz)?.label ?? tz}.
          </p>

          <div role="radiogroup" aria-label="Day" className="-mx-5 mt-8 flex gap-2.5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
            {days.map((d) => {
              const p = dayParts(d.label);
              const open = d.times.some((t) => !t.taken);
              const on = shown?.key === d.key;
              return (
                <button
                  key={d.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={!open}
                  onClick={() => {
                    setDay(d.key);
                    setSlot(null);
                  }}
                  className={`flex min-h-[5rem] w-[4.6rem] shrink-0 flex-col items-center justify-center border transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-35 ${
                    on ? "border-world-text bg-world-text text-world-bg" : "border-world-text/25 text-world-text hover:border-world-text"
                  }`}
                >
                  <span className="text-[0.72rem] opacity-75">{p.weekday}</span>
                  <span className="font-display text-[1.5rem] leading-tight">{p.date}</span>
                  <span className="text-[0.7rem] opacity-75">{p.month}</span>
                </button>
              );
            })}
          </div>

          {shown && (
            <div role="radiogroup" aria-label="Time" className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {shown.times.map((t) => {
                const on = slot === t.start;
                return (
                  <button
                    key={t.start}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={t.taken}
                    onClick={() => {
                      setSlot(t.start);
                      setError(null);
                    }}
                    className={`flex min-h-14 flex-col items-center justify-center rounded-full border px-4 transition-colors duration-300 disabled:cursor-not-allowed disabled:line-through disabled:opacity-35 ${
                      on ? "border-world-text bg-world-text text-world-bg" : "border-world-text/30 text-world-text hover:border-world-text"
                    }`}
                  >
                    <span className="text-[0.98rem] tabular-nums">{t.time}</span>
                    {tz !== IST && <span className="text-[0.68rem] opacity-70">{t.ist} in India</span>}
                    {t.taken && <span className="sr-only">, taken</span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* ── 2. The call ── */}
        <section hidden={step !== 1} aria-labelledby="c-call">
          <h2 id="c-call" className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-light leading-tight">
            How would you like to meet?
          </h2>
          <div role="radiogroup" aria-label="Call" className="mt-8 grid gap-4 sm:grid-cols-2">
            {CONSULTATION_MODES.map((m) => {
              const on = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    setMode(m.id);
                    setError(null);
                  }}
                  className={`flex flex-col items-start gap-3 border p-7 text-left transition-colors duration-300 ${on ? "border-world-text bg-world-text text-world-bg" : "border-world-text/25 hover:border-world-text"}`}
                >
                  <span aria-hidden className={`size-[9px] rotate-45 border ${on ? "border-world-bg bg-world-bg" : "border-world-accent"}`} />
                  <span className="font-display text-[1.7rem] font-light leading-tight">{m.label}</span>
                  <span className={`text-[0.95rem] leading-relaxed ${on ? "text-world-bg/80" : "text-world-muted"}`}>{m.line}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── 3. Your brief ── */}
        <section hidden={step !== 2} aria-labelledby="c-brief" className={step === 2 ? "flex flex-col gap-10" : "hidden"}>
          <h2 id="c-brief" className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-light leading-tight">
            Tell us about the occasion
          </h2>
          <fieldset>
            <legend className={legend}>The occasion</legend>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {OCCASIONS.map((o) => (
                <label key={o} className="cursor-pointer">
                  <input type="radio" name="occasion-choice" checked={occasion === o} onChange={() => (setOccasion(o), setError(null))} className="peer sr-only" />
                  <span className={chip}>{o}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
            <Field id="eventDate" label="Date of the occasion" type="date" optional />
            <div>
              <label htmlFor="references" className={`${legend} block`}>
                Pinterest board or links <span className="[letter-spacing:0.12em]">(optional)</span>
              </label>
              <input id="references" name="references" type="text" placeholder="https://" className={field} />
            </div>
          </div>
          <fieldset>
            <legend className={legend}>
              Budget <span className="[letter-spacing:0.12em]">(optional)</span>
            </legend>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {BUDGETS.map((b) => (
                <label key={b} className="cursor-pointer">
                  <input type="radio" name="budget-choice" checked={budget === b} onChange={() => setBudget(b)} className="peer sr-only" />
                  <span className={`${chip} !tracking-[0.12em]`}>{b}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className={legend}>
              Your usual size <span className="[letter-spacing:0.12em]">(optional)</span>
            </legend>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {SIZES.map((s) => (
                <label key={s} className="cursor-pointer">
                  <input type="radio" name="size-choice" checked={size === s} onChange={() => setSize(s)} className="peer sr-only" />
                  <span className={`${chip} min-w-14`}>{s}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="preferences" className={`${legend} block`}>
              Your preferences <span className="[letter-spacing:0.12em]">(optional)</span>
            </label>
            <textarea id="preferences" name="preferences" rows={3} placeholder="Colours you love, silhouettes you are drawn to, anything about fit" className={`${field} resize-y py-3 leading-relaxed`} />
          </div>
        </section>

        {/* ── 4. Confirm ── */}
        <section hidden={step !== 3} aria-labelledby="c-confirm" className={step === 3 ? "flex flex-col gap-10" : "hidden"}>
          <h2 id="c-confirm" className="font-display text-[clamp(1.8rem,3vw,2.4rem)] font-light leading-tight">
            Your details
          </h2>
          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
            <Field id="name" label="Name" type="text" autoComplete="name" defaultValue={prefill.name} />
            <Field id="email" label="Email" type="email" autoComplete="email" defaultValue={prefill.email} />
            <Field id="phone" label={mode === "PHONE" ? "The number to call" : "Phone or WhatsApp"} type="tel" autoComplete="tel" optional={mode !== "PHONE"} defaultValue={prefill.phone} />
          </div>

          <dl className="border-y border-world-border">
            {[
              ["When", when ? `${when.day}, ${when.time}` : "—"],
              ["Call", CONSULTATION_MODES.find((m) => m.id === mode)?.label ?? "—"],
              ["Occasion", occasion || "—"],
              ...(budget ? [["Budget", budget]] : []),
              ...(size ? [["Size", size]] : []),
              ["Fee", "Confirmed with you by the house before the session"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-6 border-t border-world-border py-4 first:border-t-0">
                <dt className={legend}>{k}</dt>
                <dd className="text-right text-world-text">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="-mt-4 text-[0.9rem] leading-relaxed text-world-muted">
            Nothing is paid now. The house confirms your consultation within a working day, with your calendar invitation and, for a video call, its link.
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
          {step < 3 ? "Continue" : pending ? "Booking" : "Book your consultation"}
        </button>
      </div>
    </form>
  );
}
