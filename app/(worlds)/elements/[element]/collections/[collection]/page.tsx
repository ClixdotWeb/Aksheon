import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isElementId, worlds } from "@/themes";
import { getCollection, getCollections } from "@/lib/cms";
import { getLooks, getProducts } from "@/lib/commerce";
import { PageHero } from "@/components/ui/PageHero";
import { Media } from "@/components/ui/Media";
import { ButtonLink, Container, SectionHeading } from "@/components/ui/Section";
import { ShopListing } from "@/components/commerce/ShopListing";
import { LOOK_PHOTOS, type PhotoKey } from "@/lib/media";

type Props = PageProps<"/elements/[element]/collections/[collection]">;

const LOOKBOOK: PhotoKey[] = ["ivory-sari", "cream-sherwani-door", "turmeric-lehenga", "white-sherwani-window", "couple-ivory-gold", "kundan-portrait"];

// Themed by its params, like the Element pages (see their layout): no neutral placeholder to show.
export const instant = false;

export async function generateStaticParams() {
  return (await getCollections()).map((c) => ({ element: c.element, collection: c.slug }));
}

async function load(params: Props["params"]) {
  const { element, collection } = await params;
  if (!isElementId(element)) return null;
  return getCollection(element, collection);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load(params);
  return c ? { title: c.name, description: c.tagline } : {};
}

// Collection page — Element anatomy scoped to one collection (CLAUDE.md §4.3).
// Swarnamayura is the reference implementation for The Couture (§5).
export default async function CollectionPage({ params }: Props) {
  const collection = await load(params);
  if (!collection) notFound();
  const [products, looks] = await Promise.all([getProducts({ collection: collection.slug }), getLooks()]);

  return (
    <>
      <PageHero
        eyebrow={worlds[collection.element].shortName}
        title={collection.name}
        tagline={collection.tagline}
        media={`${collection.name} campaign`}
        photo="couple-ivory-gold"
        actions={[{ href: "#shop", label: "Discover the pieces" }]}
      />

      <section className="py-24 md:py-32">
        <Container className="grid items-center gap-12 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
          <div className="flex flex-col gap-6">
            <p className="label-caps text-world-accent">From sketch to silk</p>
            <h2 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-light leading-[1.08]">
              India&rsquo;s heritage, held like a museum treasure.
            </h2>
            <p className="max-w-lg text-world-muted">{collection.story}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Media label="Gold embroidery, close" src="gold-embroidery-dark" sizes="(min-width: 1024px) 30vw, 50vw" className="aspect-[3/4]" />
            <Media label="The finished look" src="ivory-sari" position="top" sizes="(min-width: 1024px) 30vw, 50vw" className="mt-16 aspect-[3/4]" />
          </div>
        </Container>
      </section>

      <section className="pb-24 md:pb-32">
        <Container>
          <SectionHeading align="left" title="Lookbook" />
        </Container>
        <ul className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 md:px-10">
          {LOOKBOOK.map((key, i) => (
            <li key={key} className={`shrink-0 snap-start ${i % 3 === 0 ? "w-[78%] md:w-[40%]" : "w-[62%] md:w-[26%]"}`}>
              <Media label={`Lookbook image ${i + 1}`} src={key} position="top" sizes="(min-width: 768px) 40vw, 80vw" className="aspect-[3/4]" />
            </li>
          ))}
        </ul>
      </section>

      <ShopListing title="The pieces" chips={[...new Set(products.map((p) => p.category))]} products={products} />

      <section className="border-t border-world-border py-24 md:py-32">
        <Container>
          <SectionHeading title="Shop the look" intro="Complete pairings, as styled for the campaign." />
          <ul className="mt-14 grid gap-5 md:grid-cols-3">
            {looks.map((l, i) => (
              <li key={l.id}>
                <Link href="#shop" className="group flex flex-col gap-4">
                  <div className="overflow-hidden">
                    <Media label={`${l.name}: full look`} src={LOOK_PHOTOS[i % LOOK_PHOTOS.length]} position="top" sizes="(min-width: 768px) 33vw, 100vw" className="aspect-[3/4] transition-transform duration-(--world-duration) ease-world group-hover:scale-[1.03]" />
                  </div>
                  <span className="font-display text-2xl">{l.name}</span>
                  <span className="text-sm text-world-muted">{l.productIds.length} pieces</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-16 text-center">
            <ButtonLink href="/the-style">Book a styling session</ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
