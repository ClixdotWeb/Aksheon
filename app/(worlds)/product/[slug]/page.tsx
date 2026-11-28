import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { worlds } from "@/themes";
import { getAllProductSlugs, getProduct, getProducts, getProductsByIds } from "@/lib/commerce";
import { formatINR } from "@/lib/format";
import { Media } from "@/components/ui/Media";
import { Container, SectionHeading } from "@/components/ui/Section";
import { ProductCard } from "@/components/commerce/ProductCard";
import { PurchasePanel } from "@/components/commerce/PurchasePanel";

export async function generateStaticParams() {
  return (await getAllProductSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  return product ? { title: product.name, description: product.description } : {};
}

// Product detail page (CLAUDE.md §4.4). TODO: Product/Offer structured data (§10).
export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const world = worlds[product.element];
  const [look, related] = await Promise.all([
    getProductsByIds(product.completeTheLookIds),
    getProducts({ collection: product.collection }),
  ]);
  const alsoLike = related.filter((p) => p.id !== product.id && !product.completeTheLookIds.includes(p.id)).slice(0, 4);
  const views = [
    { label: "Front", img: product.images.front },
    { label: "Back", img: product.images.back },
    ...(product.images.details ?? []).map((img, i) => ({ label: `Detail ${i + 1}`, img })),
  ];

  return (
    <>
      <Container className="grid gap-10 pb-24 pt-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-16">
        {/* Gallery: stacked on desktop, swipe rail on mobile */}
        <div className="-mx-5 flex snap-x snap-mandatory gap-2 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-2 md:gap-3 md:overflow-visible md:px-0">
          {views.map((v, i) => (
            <Media
              key={v.label}
              label={`${product.name} — ${v.label}`}
              src={v.img}
              position="top"
              priority={i === 0}
              sizes={i === 0 ? "(min-width: 1024px) 55vw, 90vw" : "(min-width: 1024px) 28vw, 90vw"}
              className={`aspect-[4/5] w-[86%] shrink-0 snap-start md:w-auto ${i === 0 ? "md:col-span-2" : ""}`}
            />
          ))}
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <nav aria-label="Breadcrumb" className="label-caps text-[0.625rem] text-world-muted">
            <Link href={`/elements/${product.element}`} className="hover:text-world-text">{world.shortName}</Link>
            {product.collection && (
              <>
                <span className="mx-2">/</span>
                <Link href={`/elements/${product.element}/collections/${product.collection}`} className="hover:text-world-text capitalize">
                  {product.collection}
                </Link>
              </>
            )}
            <span className="mx-2">/</span>
            {product.category}
          </nav>
          <h1 className="mt-5 font-display text-[clamp(2.25rem,3.4vw,3.25rem)] font-light leading-[1.05]">{product.name}</h1>
          <p className="mt-3 text-lg">{formatINR(product.price)}</p>
          <p className="mt-5 text-world-muted">{product.description}</p>

          <div className="mt-8">
            <PurchasePanel product={product} />
          </div>

          <p className="mt-5 text-sm text-world-muted">
            {product.madeToOrder ? `Made to order · ready in about ${product.leadTimeDays} days` : "Ready to ship"}
          </p>

          <div className="mt-8 border-b border-world-border">
            {[
              ["Details", product.description],
              ["Fabric & craft", [product.fabric, product.technique].filter(Boolean).join(" · ")],
              ["Care", product.care],
              ["Shipping & returns", "Check delivery by pincode above. Ready, made-to-order and custom pieces each follow the house return policy."],
            ].map(([title, body], i) => (
              <details key={title} open={i === 0} className="group border-t border-world-border">
                <summary className="label-caps flex min-h-13 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
                  {title}
                  <span aria-hidden className="text-base transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="pb-5 text-sm text-world-muted">{body}</p>
              </details>
            ))}
          </div>
        </aside>
      </Container>

      <section className="border-t border-world-border py-24 md:py-32">
        <Container className="grid items-center gap-10 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
          <div className="flex flex-col gap-5">
            <p className="label-caps text-world-accent">The story of this piece</p>
            <h2 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-light leading-[1.05]">From sketch to silk.</h2>
            <p className="text-world-muted">The design sketch beside the finished piece: every motif drawn by hand before it is woven or embroidered.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Media label="Gold embroidery, close" src="gold-embroidery-dark" sizes="(min-width: 1024px) 30vw, 50vw" className="aspect-[3/4]" />
            <Media label={product.name} src={product.images.front} position="top" sizes="(min-width: 1024px) 30vw, 50vw" className="aspect-[3/4]" />
          </div>
        </Container>
      </section>

      {look.length > 0 && (
        <section className="pb-24 md:pb-32">
          <Container className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16">
            <Media label={`The complete look with ${product.name}`} src={product.images.back} position="top" sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-[4/5]" />
            <div>
              <SectionHeading align="left" title="Complete the look" />
              <ul className="mt-8 border-b border-world-border">
                {look.map((p) => (
                  <li key={p.id} className="flex items-center gap-5 border-t border-world-border py-4">
                    <Media label={p.name} src={p.images.front} position="top" sizes="96px" className="h-28 w-22 shrink-0" />
                    <div className="flex-1">
                      <Link href={`/product/${p.slug}`} className="font-display text-xl hover:text-world-accent">{p.name}</Link>
                      <p className="text-sm text-world-muted">{formatINR(p.price)}</p>
                    </div>
                    <Link href={`/product/${p.slug}`} className="nav-link">View</Link>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </section>
      )}

      {alsoLike.length > 0 && (
        <section className="border-t border-world-border py-24 md:py-32">
          <Container>
            <SectionHeading title="You may also like" />
            <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-5 lg:grid-cols-4">
              {alsoLike.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}
    </>
  );
}
