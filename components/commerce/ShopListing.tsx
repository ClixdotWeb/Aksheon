import Link from "next/link";
import type { Product } from "@/lib/types";
import { Container } from "@/components/ui/Section";
import { ProductBrowser, type ChipGroup } from "./ProductBrowser";

/**
 * The listing layout used by /shop, Element and collection pages:
 * title block · category chips (clickable) · toolbar · grid (filter panel on demand).
 * A chip is either a category name or a labelled group of categories.
 */
export function ShopListing({
  products,
  title,
  intro,
  breadcrumb,
  chips = [],
  id = "shop",
  headingLevel = "h2",
}: {
  products: Product[];
  title: string;
  intro?: string;
  breadcrumb?: { href: string; label: string }[];
  chips?: (string | ChipGroup)[];
  id?: string;
  headingLevel?: "h1" | "h2";
}) {
  const Heading = headingLevel;
  const groups: ChipGroup[] = chips.map((c) => (typeof c === "string" ? { label: c, categories: [c] } : c));
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <Container className="pb-10 pt-16 text-center md:pt-20">
        {breadcrumb && (
          <nav aria-label="Breadcrumb" className="label-caps text-[0.625rem] text-world-muted">
            {breadcrumb.map((b, i) => (
              <span key={b.href}>
                {i > 0 && <span className="mx-2">/</span>}
                <Link href={b.href} className="hover:text-world-text">
                  {b.label}
                </Link>
              </span>
            ))}
          </nav>
        )}
        <Heading id={`${id}-title`} className="heading-caps mt-5 text-[clamp(2.5rem,6vw,4.5rem)] text-world-text">
          {title}
        </Heading>
        {intro && <p className="mx-auto mt-4 max-w-xl text-[0.975rem] leading-relaxed text-world-muted">{intro}</p>}
      </Container>

      <ProductBrowser products={products} chips={groups} />
    </section>
  );
}
