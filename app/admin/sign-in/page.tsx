import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

// The admin's door: the house's wordmark on black, and a sign-in card on ivory.
export default function AdminSignIn() {
  return (
    <main className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      <section aria-hidden className="relative hidden overflow-hidden bg-house-black lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_85%_0%,color-mix(in_srgb,var(--house-gold)_22%,transparent),transparent_60%)]" />
        <div className="relative flex h-full flex-col items-center justify-center px-12 text-center">
          <span
            className="block aspect-[1002/346] w-[min(26rem,80%)]"
            style={{
              background: "linear-gradient(100deg, var(--house-gold) 0%, var(--house-gold-light) 50%, var(--house-gold) 100%)",
              maskImage: "url(/assets/logo/logo-lockup.png)",
              WebkitMaskImage: "url(/assets/logo/logo-lockup.png)",
              maskSize: "100% 100%",
              WebkitMaskSize: "100% 100%",
            }}
          />
          <p className="label-caps mt-12 text-[0.6rem] text-house-champagne/60">The house, behind the curtain</p>
        </div>
      </section>
      <section className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-[25rem]">
          <p className="label-caps text-[0.62rem] text-world-accent">Akshéon · Admin</p>
          <h1 className="mt-4 font-display text-[2.6rem] font-light leading-tight text-world-text">Welcome back</h1>
          <p className="mt-2 text-[0.95rem] text-world-muted">Sign in to look after the house.</p>
          <Suspense>
            <SignInForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
