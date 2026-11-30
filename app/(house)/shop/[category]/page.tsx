import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, piecesIn } from "@/lib/categories";
import { getProducts } from "@/lib/commerce";
import { Media } from "@/components/ui/Media";
import { Container, SectionHeading } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { ProductCard } from "@/components/commerce/ProductCard";

// Built ahead of time, and nothing without its category: no placeholder to show first.
export const instant = false;

const find = (slug: string) => CATEGORIES.find((c) => c.slug === slug);

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/shop/[category]">): Promise<Metadata> {
  const category = find((await params).category);
  return category ? { title: category.name, description: category.line } : {};
}

// One category of The Season's Edit: its photograph and a line, its pieces, then the other three.
// World: house. Motion: rises.
export default async function CategoryPage({ params }: PageProps<"/shop/[category]">) {
  const category = find((await params).category);
  if (!category) notFound();
  const pieces = piecesIn(category, await getProducts());
  const others = CATEGORIES.filter((c) => c !== category);

  return (
    <>
      <section data-text-static className="grid bg-house-parchment text-house-umber-deep lg:h-[calc(100svh-5.25rem)] lg:min-h-[560px] lg:grid-cols-2">
        <div className="order-2 flex items-center px-6 py-14 md:px-10 lg:order-1 lg:justify-center lg:py-10">
          <div className="w-full max-w-[30rem]">
            <nav aria-label="Breadcrumb" className="label-caps text-[0.64rem] text-house-gold-deep motion-safe:animate-rise">
              <Link href="/shop" className="hover:text-house-umber-deep">
                Shop
              </Link>
              <span aria-hidden className="mx-3">·</span>
              <span aria-current="page">The Season&rsquo;s Edit</span>
            </nav>
            <h1 className="mt-6 font-display text-[clamp(3.4rem,8vw,7.5rem)] font-light leading-[0.95] tracking-[-0.01em] motion-safe:animate-rise motion-safe:[animation-delay:100ms]">{category.name}</h1>
            <p className="mt-7 max-w-[24rem] text-[1.05rem] leading-[1.75] motion-safe:animate-rise motion-safe:[animation-delay:220ms]">{category.line}</p>
            <a
              href="#pieces"
              className="label-caps mt-10 inline-flex min-h-14 items-center justify-center rounded-full border border-house-umber-deep/80 px-10 transition-colors duration-500 hover:bg-house-umber-deep hover:text-house-parchment motion-safe:animate-rise motion-safe:[animation-delay:340ms]"
            >
              {pieces.length === 1 ? "See the piece" : `See the ${pieces.length} pieces`}
            </a>
          </div>
        </div>
        <div className="relative order-1 aspect-[4/5] overflow-hidden sm:aspect-[4/3] lg:order-2 lg:aspect-auto">
          <div className="absolute inset-0 motion-safe:animate-settle">
            <Media label="" src={category.image} priority sizes="(min-width: 1024px) 50vw, 100vw" className="absolute inset-0" imgClassName={category.crop} />
          </div>
        </div>
      </section>

      <section id="pieces" aria-label={category.name} className="scroll-mt-[5.25rem] py-20 md:py-28">
        <Container>
          {/* A few pieces stand together in the middle rather than trailing off to one side */}
          <ul className="flex flex-wrap justify-center gap-x-4 gap-y-12 md:gap-x-6">
            {pieces.map((p) => (
              <li key={p.id} className="w-[calc(50%-0.5rem)] md:w-[calc(33.333%-1rem)] lg:w-[calc(25%-1.125rem)]">
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="border-t border-world-border pb-24 pt-20 md:pb-32 md:pt-28">
        <Container>
          <SectionHeading title="More from the Edit" action={{ href: "/shop", label: "All pieces" }} align="left" />
          <Reveal as="ul" threshold={0.15} className="mt-12 grid grid-cols-3 gap-1.5 md:mt-14">
            {others.map((c, i) => (
              <li key={c.slug} className="rv-rise" style={{ ["--rv-delay" as string]: `${i * 120}ms` }}>
                <Link href={`/shop/${c.slug}`} className="group relative block overflow-hidden">
                  <Media label={c.name} src={c.image} sizes="33vw" className="aspect-[2/3]" imgClassName={`transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] ${c.crop}`} />
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-house-black/60 to-transparent" />
                  <span className="absolute inset-x-0 bottom-[9%] text-center font-sans text-[clamp(0.72rem,1.6vw,1.5rem)] uppercase tracking-[0.16em] text-house-ivory">{c.name}</span>
                </Link>
              </li>
            ))}
          </Reveal>
        </Container>
      </section>
    </>
  );
}
