"use client";

import Link from "next/link";
import { useState } from "react";

const field =
  "min-h-14 w-full border border-world-border bg-transparent px-5 text-[0.98rem] text-world-text outline-none transition-colors duration-300 placeholder:text-world-muted focus:border-world-text";

/**
 * Sign in: email and password, a link to reset the password and one back to the house, the
 * terms to accept, then Sign in (enabled once the terms are accepted) and Create account.
 * TODO: connect to the auth provider (CLAUDE.md §8: Auth.js or Clerk).
 */
export function SignInForm() {
  const [agreed, setAgreed] = useState(false);
  const [note, setNote] = useState("");

  return (
    <form
      className="mx-auto mt-12 flex w-full max-w-[34rem] flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setNote("Sign-in opens with the house's accounts. Until then, the atelier is happy to help by appointment.");
      }}
    >
      <label className="sr-only" htmlFor="signin-email">
        Email
      </label>
      <input id="signin-email" type="email" required autoComplete="email" placeholder="Email" className={field} />
      <label className="sr-only" htmlFor="signin-password">
        Password
      </label>
      <input id="signin-password" type="password" required autoComplete="current-password" placeholder="Password" className={field} />

      <div className="flex items-center justify-between gap-4 text-[0.9rem] text-world-text">
        <Link href="/contact" className="underline decoration-world-border underline-offset-4 hover:decoration-world-text">
          Forgot your password?
        </Link>
        <Link href="/" className="underline decoration-world-border underline-offset-4 hover:decoration-world-text">
          Back to the house
        </Link>
      </div>

      <label className="flex items-center gap-3 text-[0.9rem] text-world-text">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="size-4 accent-[var(--world-text)]" />
        <span>
          I agree with the{" "}
          <Link href="/legal/terms" className="underline decoration-world-accent underline-offset-4">
            terms and conditions
          </Link>
        </span>
      </label>

      <button
        type="submit"
        disabled={!agreed}
        className="label-caps mt-2 inline-flex min-h-14 items-center justify-center rounded-full bg-world-text px-10 text-world-bg transition-[background-color,opacity] duration-500 hover:bg-world-accent disabled:cursor-not-allowed disabled:opacity-40"
      >
        Sign in
      </button>
      <Link
        href="/contact"
        className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-world-text px-10 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg"
      >
        Create account
      </Link>
      {note && (
        <p role="status" className="text-center text-[0.9rem] text-world-muted">
          {note}
        </p>
      )}
    </form>
  );
}
