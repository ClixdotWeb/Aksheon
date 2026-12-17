"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { requestAppointment } from "@/app/(house)/actions";
import { DatePicker } from "@/components/house/DatePicker";

const SUBJECTS = [
  { id: "styling", label: "Styling" },
  { id: "makeup", label: "Makeup" },
  { id: "custom-fit", label: "Custom Fit" },
  { id: "piece", label: "A piece" },
  { id: "order", label: "An order" },
  { id: "other", label: "Something else" },
] as const;

export const field =
  "min-h-12 w-full border-0 border-b border-world-text/35 bg-transparent px-0 text-[1rem] text-world-text outline-none transition-colors duration-300 placeholder:text-world-muted/70 focus:border-world-text";

export function Field({ id, label, optional, ...input }: { id: string; label: string; optional?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="label-caps block text-[0.62rem] text-world-muted">
        {label}
        {optional && <span className="[letter-spacing:0.12em]"> (optional)</span>}
      </label>
      {input.type === "date" ? (
        <DatePicker id={id} name={id} label={label} min={input.min ? String(input.min) : undefined} max={input.max ? String(input.max) : undefined} fromToday />
      ) : (
        <input id={id} name={id} required={!optional} className={field} {...input} />
      )}
    </div>
  );
}

/**
 * Request an appointment: what it is about, who is asking, when, and a few words.
 * Sent to the house (Admin → Enquiries), where the team answers it.
 */
export function ContactForm({ about, person }: { about?: string; person?: string }) {
  const [subject, setSubject] = useState<string>(SUBJECTS.some((s) => s.id === about) ? about! : "styling");
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="flex flex-col gap-9"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        start(async () => {
          const r = await requestAppointment(data);
          setNote(r);
          if (r.ok) form.reset();
          else if ("field" in r && r.field) form.querySelector<HTMLElement>(`[name="${r.field}"]`)?.focus();
        });
      }}
    >
      <fieldset>
        <legend className="label-caps text-[0.62rem] text-world-muted">This is about</legend>
        <div className="mt-4 flex flex-wrap gap-2.5">
          {SUBJECTS.map((s) => (
            <label key={s.id} className="cursor-pointer">
              <input type="radio" name="about" value={s.id} checked={subject === s.id} onChange={() => setSubject(s.id)} className="peer sr-only" />
              <span className="label-caps flex min-h-11 items-center rounded-full border border-world-text/55 px-5 text-[0.62rem] text-world-text transition-colors duration-300 hover:border-world-text peer-checked:border-world-text peer-checked:bg-world-text peer-checked:text-world-bg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-world-accent">
                {s.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
        <Field id="name" label="Name" type="text" autoComplete="name" />
        <Field id="city" label="City" type="text" autoComplete="address-level2" />
        <Field id="email" label="Email" type="email" autoComplete="email" />
        <Field id="phone" label="Phone or WhatsApp" type="tel" autoComplete="tel" optional />
        <Field id="date" label="Preferred date" type="date" optional />
      </div>

      <div>
        <label htmlFor="message" className="label-caps block text-[0.62rem] text-world-muted">
          A few words
        </label>
        <textarea id="message" name="message" required rows={4} defaultValue={person ? `I would like to book ${person}. The occasion is ` : undefined} placeholder="The occasion, the piece, or the idea" className={`${field} resize-y py-3 leading-relaxed`} />
      </div>

      <div>
        <button
          type="submit"
          disabled={pending}
          className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-world-text/80 px-10 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg max-sm:w-full"
        >
          {pending ? "Sending" : "Request an appointment"}
        </button>
        <p role="status" className="mt-5 max-w-md text-[0.9rem] leading-relaxed text-world-muted">
          {note ? (
            <span className={note.ok ? "text-world-text" : undefined}>{note.message}</span>
          ) : (
            <Link href="/legal/privacy" className="underline underline-offset-4">
              Read our privacy policy
            </Link>
          )}
        </p>
      </div>
    </form>
  );
}

/** The form with its subject taken from the link that led here (/contact?about=makeup). */
export function ContactFormFromLink() {
  const params = useSearchParams();
  const about = params.get("about") ?? undefined;
  // From a stylist's profile (Book …): the request names them.
  const person = params.get("with")?.slice(0, 80) || undefined;
  return <ContactForm key={`${about}|${person}`} about={about} person={person} />;
}
