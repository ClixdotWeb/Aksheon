"use client";

import { useRef, useState, useTransition } from "react";
import { submitReview } from "@/app/(house)/actions";

/** "Write a review": stars, a few words, up to three photographs. Shown once the house has read it. */
export function ReviewForm({ slug, name }: { slug: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const line = "min-h-12 w-full border-b border-world-text/35 bg-transparent text-[0.98rem] text-world-text outline-none transition-colors placeholder:text-world-muted/70 focus:border-world-text";

  if (note?.ok) return <p role="status" className="border-l-2 border-house-gold pl-5 text-[0.98rem] leading-relaxed">{note.text}</p>;
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="label-caps inline-flex min-h-12 items-center border border-world-text/60 px-8 text-[0.66rem] transition-colors duration-500 hover:bg-world-text hover:text-world-bg">
        Write a review
      </button>
    );
  return (
    <form
      ref={form}
      className="flex max-w-xl flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("rating", String(rating));
        start(async () => {
          const r = await submitReview(fd);
          setNote({ ok: r.ok, text: r.message });
          if (!r.ok && "field" in r && r.field) form.current?.querySelector<HTMLElement>(`#${r.field}`)?.focus();
        });
      }}
    >
      <input type="hidden" name="slug" value={slug} />
      <fieldset id="rv-rating" tabIndex={-1}>
        <legend className="label-caps text-[0.66rem] text-world-muted">Your rating of {name}</legend>
        <div className="mt-3 flex gap-1" role="radiogroup">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} ${n === 1 ? "star" : "stars"}`} onClick={() => setRating(n)} className={`text-[1.6rem] leading-none transition-colors ${n <= rating ? "text-house-gold" : "text-world-text/20 hover:text-house-gold/60"}`}>
              ★
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-6 sm:grid-cols-2">
        <input id="rv-name" name="name" placeholder="Your name" autoComplete="name" className={line} />
        <input id="rv-email" name="email" type="email" placeholder="Email (never shown)" autoComplete="email" className={line} />
      </div>
      <input name="title" placeholder="In a few words" className={line} />
      <textarea id="rv-body" name="body" rows={4} placeholder="How does it feel, fit, look?" className={`${line} py-3`} />
      <label className="text-[0.9rem] text-world-muted">
        Photographs (up to three)
        <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple className="mt-2 block text-[0.86rem]" />
      </label>
      {note && !note.ok && <p role="alert" className="text-[0.92rem]">{note.text}</p>}
      <div>
        <button type="submit" disabled={sending} className="label-caps min-h-12 border border-world-text bg-world-text px-10 text-[0.66rem] text-world-bg transition-colors duration-500 hover:bg-transparent hover:text-world-text disabled:opacity-50">
          {sending ? "Sending" : "Send review"}
        </button>
      </div>
    </form>
  );
}
