import Link from "next/link";

/** The heading of an account page, with the way back to the account. World: house. Motion: rises. */
export function AccountHeader({ eyebrow, title, intro }: { eyebrow?: string; title: string; intro: string }) {
  return (
    <header className="mx-auto max-w-3xl text-center">
      <nav aria-label="Breadcrumb" className="label-caps text-[0.62rem] text-world-muted motion-safe:animate-rise">
        <Link href="/account" className="hover:text-world-text">
          {eyebrow ?? "Your account"}
        </Link>
      </nav>
      <h1 className="mt-5 font-display text-[clamp(2.6rem,6vw,4.5rem)] font-light leading-[1.02] motion-safe:animate-rise motion-safe:[animation-delay:100ms]">{title}</h1>
      <p className="mx-auto mt-6 max-w-xl text-[1.02rem] leading-[1.75] text-world-muted motion-safe:animate-rise motion-safe:[animation-delay:200ms]">{intro}</p>
    </header>
  );
}
