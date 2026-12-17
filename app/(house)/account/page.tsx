import Link from "next/link";
import { AccountHeader } from "@/components/house/account/AccountHeader";
import { Container } from "@/components/ui/Section";

export const metadata = { title: "Your Account", robots: { index: false, follow: true } };

const ROOMS = [
  { label: "Orders", title: "Your orders", body: "Follow an order from the atelier to your door, with its courier and every step.", href: "/account/orders", cta: "Track an order" },
  { label: "Made to measure", title: "Your bespoke pieces", body: "Where each piece made for you is in the atelier: design, cutting, stitching, quality check.", href: "/account/bespoke", cta: "Follow a piece" },
  { label: "The Style", title: "Your appointments", body: "Consultations, stylists and makeup artists: quotations to accept, calls to join, follow-ups.", href: "/account/appointments", cta: "View appointments" },
  { label: "Saved", title: "Your wishlist", body: "The pieces you have kept for later, ready to add to your bag.", href: "/account/wishlist", cta: "Open the wishlist" },
];

// The account (CLAUDE.md §7): every room a customer can follow without signing in. World: house.
export default function AccountPage() {
  return (
    <section className="pb-24 pt-14 md:pb-32 md:pt-20">
      <AccountHeader eyebrow="The house" title="Your Account" intro="Your orders, pieces made to measure, appointments and saved pieces, each in one place." />
      <Container className="mt-14 md:mt-16">
        <ul className="mx-auto grid max-w-5xl gap-4 sm:grid-cols-2">
          {ROOMS.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="group flex h-full min-h-[15rem] flex-col gap-4 border border-world-border p-8 transition-colors duration-(--world-duration) ease-world hover:bg-world-surface">
                <span className="label-caps text-[0.62rem] text-world-accent">{r.label}</span>
                <span className="font-display text-[2rem] font-light leading-tight">{r.title}</span>
                <span className="flex-1 text-[0.95rem] leading-relaxed text-world-muted">{r.body}</span>
                <span className="nav-link self-start text-[0.66rem]">{r.cta}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mx-auto mt-12 max-w-xl text-center text-[0.92rem] text-world-muted">
          Accounts with saved measurements and addresses open soon.{" "}
          <Link href="/account/login" className="underline underline-offset-4">
            Sign in
          </Link>{" "}
          or{" "}
          <Link href="/contact" className="underline underline-offset-4">
            write to the house
          </Link>
          .
        </p>
      </Container>
    </section>
  );
}
