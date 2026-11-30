import { SignInForm } from "@/components/house/SignInForm";

export const metadata = { title: "Sign in" };

// Account: opened from the nav's account icon.
export default function Page() {
  return (
    <section aria-labelledby="signin-title" className="px-5 pb-28 pt-20 md:pt-28">
      <h1 id="signin-title" className="heading-caps text-center text-[clamp(2.2rem,4vw,3.4rem)] text-world-text">
        Sign in
      </h1>
      <p className="mx-auto mt-4 max-w-md text-center text-[0.95rem] text-world-muted">Your orders, appointments and pieces made to measure, in one place.</p>
      <SignInForm />
    </section>
  );
}
