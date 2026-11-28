import Link from "next/link";
import { ELEMENT_IDS } from "@/themes/types";
import { themeToCssVars, worlds } from "@/themes";
import { couture } from "@/themes/couture";
import { Logo } from "./Logo";

const columns = [
  {
    title: "Collections",
    links: ELEMENT_IDS.map((id) => ({ href: `/elements/${id}`, label: worlds[id].shortName })),
  },
  {
    title: "Services",
    links: [
      { href: "/bespoke", label: "Custom Fit" },
      { href: "/the-style", label: "Styling" },
      { href: "/beauty", label: "Beauty" },
      { href: "/contact", label: "Request an appointment" },
    ],
  },
  {
    title: "The House",
    links: [
      { href: "/journal", label: "Journal" },
      { href: "/stores", label: "Ateliers" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Client Care",
    links: [
      { href: "/account/orders", label: "Track an order" },
      { href: "/legal/shipping-returns", label: "Shipping & returns" },
      { href: "/legal/privacy", label: "Privacy" },
      { href: "/legal/terms", label: "Terms" },
    ],
  },
];

export function Footer() {
  // The Couture's night-and-gold footer on every page of the house (one footer, everywhere).
  return (
    <footer style={themeToCssVars(couture)} className="border-t border-world-border bg-world-bg text-world-text">
      <div className="mx-auto grid max-w-[1440px] gap-14 px-5 py-20 md:px-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,3fr)]">
        {/* TODO: connect to the newsletter provider. */}
        <form className="flex flex-col gap-5" aria-labelledby="join-title">
          <h2 id="join-title" className="font-display text-4xl font-light leading-tight">
            Join the House
          </h2>
          <p className="max-w-sm text-sm text-world-muted">
            First sight of new collections, private previews and appointments.
          </p>
          <div className="flex max-w-md border-b border-world-text">
            <label htmlFor="footer-email" className="sr-only">
              Email address
            </label>
            <input
              id="footer-email"
              type="email"
              placeholder="Your email"
              className="min-h-12 flex-1 bg-transparent text-base text-world-text outline-none placeholder:text-world-muted"
            />
            <button type="submit" className="nav-link px-1">
              Sign up
            </button>
          </div>
        </form>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-4">
          {columns.map((col) => (
            <div key={col.title}>
              <p className="label-caps text-world-accent">{col.title}</p>
              <ul className="mt-5 space-y-1">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="flex min-h-9 items-center text-sm text-world-muted transition-colors hover:text-world-text">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="flex flex-col items-center gap-8 px-5 pb-10 text-center md:px-10">
        <Logo size="large" />
        <div className="flex w-full max-w-[1440px] flex-col items-center justify-between gap-3 border-t border-world-border pt-6 text-xs text-world-muted sm:flex-row">
          <span>© Akshéon</span>
          <span>India · ₹ INR · English</span>
        </div>
      </div>
    </footer>
  );
}
