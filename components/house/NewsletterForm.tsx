"use client";

import { useState, useTransition } from "react";
import { joinNewsletter } from "@/app/(house)/actions";

/** Join the House: an email for the house's letters, kept with the house (Admin → Enquiries → Newsletter). */
export function NewsletterForm() {
  const [note, setNote] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-5"
      aria-labelledby="join-title"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const data = new FormData(form);
        start(async () => {
          const r = await joinNewsletter(data);
          setNote(r);
          if (r.ok) form.reset();
        });
      }}
    >
      <h2 id="join-title" className="font-display text-4xl font-light leading-tight">
        Join the House
      </h2>
      <p className="max-w-sm text-sm text-house-white/65">First sight of new collections, private previews and appointments.</p>
      <div className="flex max-w-md border-b border-house-white/60">
        <label htmlFor="footer-email" className="sr-only">
          Email address
        </label>
        <input id="footer-email" name="email" type="email" required placeholder="Your email" className="min-h-12 flex-1 bg-transparent text-base text-house-white outline-none placeholder:text-house-white/55" />
        <button type="submit" disabled={pending} className="nav-link px-1 disabled:opacity-50">
          {pending ? "Joining" : "Sign up"}
        </button>
      </div>
      <p role="status" className={`min-h-5 text-sm ${note?.ok === false ? "text-house-gold-light" : "text-house-white/65"}`}>
        {note?.message}
      </p>
    </form>
  );
}
