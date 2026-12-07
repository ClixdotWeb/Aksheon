import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { worlds } from "@/themes";
import { getAllProductSlugs, getProduct, getProducts, getProductsByIds } from "@/lib/commerce";
import { formatINR } from "@/lib/format";
import { ChevronIcon } from "@/components/ui/Icons";
import { Container, SectionHeading } from "@/components/ui/Section";
import { WishButton } from "@/components/commerce/BagParts";
import { Gallery } from "@/components/commerce/Gallery";
import { ProductCard } from "@/components/commerce/ProductCard";
import { PurchasePanel } from "@/components/commerce/PurchasePanel";
import { SizeGallery, SizeProvider } from "@/components/commerce/SizeChoice";
import { ShareButton } from "@/components/commerce/ShareButton";
import type { Media } from "@/lib/types";
import { ProductReviews } from "@/components/commerce/ProductReviews";
import { markdownToHtml, markdownToText } from "@/lib/markdown";

// Every page here is built ahead of time and is nothing without its slug: no placeholder to show first.
export const instant = false;

export async function generateStaticParams() {
  return (await getAllProductSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return {};
  return { title: product.seoTitle ?? product.name, description: markdownToText(product.description).slice(0, 170) };
}

// Product detail page (CLAUDE.md §4.4), the same for every piece in the house: photographs on the
// left, everything needed to choose and buy on the right. TODO: Product/Offer structured data (§10).
export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const world = worlds[product.element];
  const [look, related] = await Promise.all([
    getProductsByIds(product.completeTheLookIds),
    getProducts(product.collection ? { collection: product.collection } : { element: product.element }),
  ]);
  const others = related.filter((p) => p.id !== product.id);
  const more = (look.length > 0 ? look : others).slice(0, 4);
  const views = [
    { label: "Front", img: product.images.front },
    { label: "Back", img: product.images.back },
    ...(product.images.details ?? []).map((img, i) => ({ label: `Detail ${i + 1}`, img })),
  ].filter((v): v is { label: string; img: Media } => Boolean(v.img));

  // Everything said about the piece, in one column of sections under the buttons: the description,
  // its highlights and styling note (where it has them), then details and shipping.
  const details: [string, React.ReactNode][] = [
    ["Description", <div key="desc" className="rich-text" dangerouslySetInnerHTML={{ __html: markdownToHtml(product.description) }} />],
    ...(product.highlights?.length
      ? ([
          [
            "Highlights",
            <dl key="hl" className="flex flex-col gap-4">
              {product.highlights.map((h) => (
                <div key={h.title}>
                  <dt className="text-world-text">{h.title}</dt>
                  <dd className="mt-0.5">{h.body}</dd>
                </div>
              ))}
            </dl>,
          ],
        ] satisfies [string, React.ReactNode][])
      : []),
    ...(product.stylingTip
      ? ([["Styling note", <p key="tip" className="font-display text-[1.08rem] italic leading-relaxed text-world-text">{product.stylingTip}</p>]] satisfies [
          string,
          React.ReactNode,
        ][])
      : []),
    [
      "Product details",
      <dl key="d" className="grid grid-cols-[7rem_1fr] gap-y-2">
        {[
          ["Category", product.category],
          ["Fabric", product.fabric],
          ["Technique", product.technique],
          ["Care", product.care],
        ].map(
          ([k, v]) =>
            v && (
              <div key={k} className="contents">
                <dt>{k}</dt>
                <dd className="text-world-text">{v}</dd>
              </div>
            ),
        )}
      </dl>,
    ],
    [
      "Shipping, packaging & returns",
      <p key="s">
        Ready, made-to-order and custom pieces each follow the house policy.{" "}
        <Link href="/legal/shipping-returns" className="underline underline-offset-4">
          Read it in full
        </Link>
        .
      </p>,
    ],
  ];

  return (
    <SizeProvider key={product.slug} product={product}>
      <div
        data-text-static
        className="mx-auto grid w-full max-w-[1500px] grid-cols-[minmax(0,1fr)] gap-10 px-5 pb-20 pt-6 md:px-10 md:pb-28 md:pt-9 lg:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)] lg:gap-[5vw]"
      >
        <div className="lg:sticky lg:top-[7.5rem] lg:self-start">
          {product.modelStage || product.images.sizes ? <SizeGallery product={product} /> : <Gallery name={product.name} views={views} />}
        </div>

        <div>
          <div className="flex items-start justify-between gap-4">
            <Link href={`/elements/${product.element}`} className="flex min-h-11 items-center text-[0.95rem] text-world-muted hover:text-world-text">
              {world.shortName.replace(/^The\s+/, "")}
            </Link>
            <div className="flex items-center gap-1 text-world-text">
              <WishButton slug={product.slug} name={product.name} className="flex size-11 items-center justify-center text-[1.35rem]" />
              <ShareButton name={product.name} />
            </div>
          </div>
          <h1 className="mt-1 font-display text-[clamp(2rem,2.9vw,2.9rem)] font-light leading-[1.1] text-world-text">{product.name}</h1>
          {product.subtitle && <p className="label-caps mt-3 text-[0.68rem] leading-relaxed text-world-muted">{product.subtitle}</p>}
          <p className="mt-6 text-[1.4rem] tracking-[0.04em] text-world-text">{formatINR(product.price)}</p>
          {product.price !== null && <p className="mt-1 text-[0.9rem] text-world-muted">Inclusive of all taxes</p>}

          <div className="mt-9">
            <PurchasePanel product={product} />
          </div>

          <div className="mt-10 border-b border-world-text/20">
            {details.map(([title, body]) => (
              <details key={title} className="group border-t border-world-text/20">
                <summary className="label-caps flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-[0.7rem] text-world-text [&::-webkit-details-marker]:hidden">
                  {title}
                  <ChevronIcon className="shrink-0 text-base transition-transform duration-300 group-open:rotate-180" />
                </summary>
                <div className="pb-6 text-[0.93rem] leading-relaxed text-world-muted">{body}</div>
              </details>
            ))}
          </div>
        </div>
      </div>

      <ProductReviews productId={product.id} slug={product.slug} name={product.name} />

      {more.length > 0 && (
        <section className="border-t border-world-border py-20 md:py-28">
          <Container>
            <SectionHeading title={look.length > 0 ? "Complete the look" : "You may also like"} />
            <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-5 lg:grid-cols-4">
              {more.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}
    </SizeProvider>
  );
}
