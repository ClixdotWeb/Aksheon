import Link from "next/link";
import { ELEMENT_IDS } from "@/themes/types";
import { themeToCssVars, worlds } from "@/themes";
import { couture } from "@/themes/couture";
import { Logo } from "./Logo";
import { NewsletterForm } from "./NewsletterForm";

const columns = [
  {
    title: "Collections",
    links: ELEMENT_IDS.map((id) => ({ href: `/elements/${id}`, label: worlds[id].shortName })),
  },
  {
    title: "Services",
    links: [
      { href: "/bespoke", label: "Custom Fit" },
      { href: "/the-style", label: "Styling & makeup" },
      { href: "/contact", label: "Request an appointment" },
    ],
  },
  {
    title: "The House",
    links: [
      { href: "/maison", label: "The Founder" },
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
    <footer style={themeToCssVars(couture)} className="border-t border-world-border bg-house-jet text-house-white">
      <div className="mx-auto grid max-w-[1440px] gap-14 px-5 py-20 md:px-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,3fr)]">
        <NewsletterForm />

        <nav aria-label="Footer" className="grid grid-cols-2 gap-10 sm:grid-cols-4">
          {columns.map((col) => (
            <div key={col.title}>
              <p className="label-caps text-house-white">{col.title}</p>
              <ul className="mt-5 space-y-1">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="flex min-h-9 items-center text-sm text-house-white/65 transition-colors hover:text-house-white">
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
        <div className="flex w-full max-w-[1440px] flex-col items-center justify-between gap-3 border-t border-world-border pt-6 text-xs text-house-white/55 sm:flex-row">
          <span>© Akshéon</span>
          <span>India · ₹ INR · English</span>
        </div>
      </div>
    </footer>
  );
}
