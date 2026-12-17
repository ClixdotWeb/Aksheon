import { AccountHeader } from "@/components/house/account/AccountHeader";
import { OrderLookup } from "@/components/house/account/OrderLookup";
import { TextLink } from "@/components/ui/Section";

export const metadata = { title: "Your Bespoke Pieces", robots: { index: false, follow: true } };

// Made to measure: where each piece is in the atelier (CLAUDE.md §4.5, §7). World: house.
export default function BespokePage() {
  return (
    <section className="px-5 pb-24 pt-14 md:px-10 md:pb-32 md:pt-20">
      <AccountHeader title="Your Bespoke Pieces" intro="From design to dispatch: follow each piece made for you, stage by stage, as the atelier works on it." />
      <div className="mt-14 md:mt-16">
        <OrderLookup focus="bespoke" />
      </div>
      <div className="mt-16 text-center">
        <TextLink href="/bespoke">Begin a piece made for you</TextLink>
      </div>
    </section>
  );
}
