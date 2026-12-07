import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ELEMENT_IDS, isElementId, themeToCssVars, worlds } from "@/themes";
import { house } from "@/themes/house";
import { RoyalScroll } from "@/components/worlds/couture/RoyalScroll";
import { FitWorld } from "@/components/worlds/fit/FitWorld";
import { EarthWorld } from "@/components/worlds/earth/EarthWorld";
import { ArtWorld } from "@/components/worlds/art/ArtWorld";
import { FutureCollectionLookbook } from "@/components/worlds/future/FutureCollectionLookbook";
import { NextCollection } from "@/components/worlds/NextCollection";
import { ROMAN } from "@/components/house/navigation";
import { WORLD_PHOTO } from "@/lib/media";
import { categoriesOf, getProducts } from "@/lib/commerce";
import { getCollections } from "@/lib/cms";
import { DoorHero } from "@/components/worlds/DoorHero";
import { Media } from "@/components/ui/Media";
import { ButtonLink, Container, SectionHeading } from "@/components/ui/Section";
import { preload } from "react-dom";
import { ShopListing } from "@/components/commerce/ShopListing";
import { ProductCard } from "@/components/commerce/ProductCard";
import { RoyalEntrance } from "@/components/worlds/couture/RoyalEntrance";
import { heroAssets } from "@/lib/heroAssets";
import { photo } from "@/lib/media";
import Image from "next/image";
import { LiveBanner } from "@/components/house/LiveBanner";
import { loadBanners } from "@/lib/commerce/house";
import royalMirror from "@/public/assets/collections/collection-banner/royalmirror.jpg";

// See the layout: the page is themed by its params, so it has no placeholder.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/elements/[element]">): Promise<Metadata> {
  const { element } = await params;
  return isElementId(element) ? { title: worlds[element].shortName, description: worlds[element].mood.join(", ") } : {};
}

// Element landing — the shared anatomy every world uses (CLAUDE.md §4.2), skinned by the world theme.
export default async function ElementPage({ params }: PageProps<"/elements/[element]">) {
  const { element } = await params;
  if (!isElementId(element)) notFound();
  const world = worlds[element];
  const [products, collections, banners] = await Promise.all([getProducts({ element }), getCollections(element), loadBanners("CATEGORY", element)]);
  const categories = categoriesOf(products);
  // The first three, in the house's order (lib/commerce): The Couture leads with the Red Banarasi Silk Saree.
  const featured = products.slice(0, 3);
  const eyebrow = `Collection ${ROMAN[ELEMENT_IDS.indexOf(element)]} of V`;
  const intro = world.mood.join(". ") + ".";

  // The Fit has its own page: young, energetic, confident, effortless (CLAUDE.md §3.2).
  if (element === "fit") {
    return <FitWorld world={world} eyebrow={eyebrow} products={products} categories={categories} />;
  }
  // The Future: a printed lookbook, then its pieces (CLAUDE.md §3.5).
  if (element === "future") {
    return (
      <FutureCollectionLookbook>
        <ShopListing title={`Shop ${world.shortName}`} chips={categories} products={products} />
      </FutureCollectionLookbook>
    );
  }
  // The Art: creative, expressive, unconventional, imaginative (CLAUDE.md §3.4).
  if (element === "art") {
    return <ArtWorld world={world} eyebrow={eyebrow} products={products} />;
  }
  // The Earth: natural, peaceful, authentic, grounded (CLAUDE.md §3.3).
  if (element === "earth") {
    return <EarthWorld world={world} eyebrow={eyebrow} products={products} />;
  }

  // The Couture opens with the royal entrance; the other worlds keep the campaign banner for now.
  const royal = element === "couture";
  const hero = royal ? heroAssets() : null;
  if (hero) {
    const first = hero.video ? (hero.poster ?? hero.bg) : hero.bg;
    preload(first ?? photo(WORLD_PHOTO.couture).src, { as: "image", fetchPriority: "high" });
  }

  return (
    <>
      {hero ? (
        <RoyalEntrance
          assets={hero}
          fallback={photo(WORLD_PHOTO.couture)}
          eyebrow={eyebrow}
          title={world.shortName}
          intro={intro}
        />
      ) : (
        /* The same entrance as The Fit and The Earth: the world's photograph full screen, its
           title centred, the nav floating over it. */
        <DoorHero
          photo={photo(WORLD_PHOTO[element])}
          label={world.shortName}
          eyebrow={eyebrow}
          title={world.shortName}
          line={intro}
        />
      )}

      {!royal && (
        <nav aria-label={`In ${world.shortName}`} className="border-b border-world-border">
          <Container className="flex justify-center gap-8 overflow-x-auto md:gap-12">
            {[
              ["#story", "Story"],
              ["#collections", "Collections"],
              ["#shop", "Shop"],
              ["/the-style", "Styling"],
            ].map(([href, label]) => (
              <Link key={href} href={href} className="nav-link shrink-0">
                {label}
              </Link>
            ))}
          </Container>
        </nav>
      )}

      {/* The Couture: after the entrance the page turns to the home page's ivory, opening on
          the royal scroll. (The nav and footer keep the Couture's night-and-bronze.) */}
      <div style={royal ? themeToCssVars(house) : undefined} className={royal ? "relative text-world-text" : undefined}>
      {/* The Couture's damask wallpaper: on the page behind everything below the entrance,
          scrolling with it (the hero keeps its own backdrop) */}
      {royal && <div aria-hidden className="couture-backdrop" />}
      {royal && <RoyalScroll />}

      {/* The story (the other worlds; The Couture tells it on the royal scroll) */}
      {!royal && (
        <section id="story" className="scroll-mt-24 py-24 md:py-32">
          <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
            <div className="flex flex-col gap-6">
              <p className="label-caps text-world-accent">The story</p>
              <h2 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] font-light leading-[1.08]">
                {collections[0]?.tagline ?? `The world of ${world.shortName}`}
              </h2>
              <p className="max-w-lg text-world-muted">
                {collections[0]?.story ?? "The story of this world arrives with its first collection."}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Media label="Silver buckles, close" src="future-white-bomber-detail" sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-[3/4]" />
              <Media label="The finished look" src="future-white-spines" position="top" sizes="(min-width: 1024px) 25vw, 50vw" className="mt-16 aspect-[3/4]" />
            </div>
          </Container>
        </section>
      )}

      {products.length > 0 ? (
        <>
          {/* The Couture: room to breathe between the royal scroll and the featured pieces */}
          <section className={`pb-24 md:pb-32 ${royal ? "pt-20 md:pt-32" : ""}`}>
            <Container>
              <SectionHeading align="left" title="Featured pieces" />
              <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-5 lg:grid-cols-3">
                {featured.map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} />
                  </li>
                ))}
              </ul>
            </Container>
          </section>
          <ShopListing
            title={`Shop ${world.shortName}`}
            chips={
              royal
                ? [
                    // The Couture shops by occasion wear; each chip gathers its pieces.
                    { label: "Sarees", categories: ["Sarees", "Blouses"] },
                    { label: "Lehengas", categories: ["Lehengas"] },
                    { label: "Sherwanis", categories: ["Sherwanis"] },
                    { label: "Indo-Western", categories: ["Indo-Western", "Shirts", "Knitwear", "Trousers", "Jackets"] },
                  ]
                : categories
            }
            products={products}
          />
        </>
      ) : (
        <section id="shop" className="border-t border-world-border py-24 text-center">
          <Container>
            <SectionHeading title="The first pieces are in the atelier" intro="Join the House to be told when they arrive." />
          </Container>
        </section>
      )}

      <LiveBanner banners={banners} />
      {!royal && (
      <section id="collections" className="scroll-mt-24 border-t border-world-border py-24 md:py-32">
        <Container>
          <SectionHeading align="left" title={`Collections of ${world.shortName}`} />
          {collections.length ? (
            <ul className="mt-10 grid gap-5 md:grid-cols-2">
              {collections.map((c) => (
                <li key={c.slug}>
                  <Link href={`/elements/${element}/collections/${c.slug}`} className="group flex flex-col gap-4">
                    <div className="overflow-hidden">
                      <Media label={`${c.name} campaign cover`} src="future-white-bomber" position="top" sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[4/5] transition-transform duration-(--world-duration) ease-world group-hover:scale-[1.03]" />
                    </div>
                    <span className="font-display text-3xl">{c.name}</span>
                    <span className="font-display text-lg italic text-world-muted">{c.tagline}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-world-muted">The first collection of this world is being prepared.</p>
          )}
        </Container>
      </section>
      )}

      {royal ? (
        /* The Couture: "Style it" as an inset, rounded banner (the home page's banner frame) */
        <section className="pb-24 pt-4 md:pb-32">
          <Container>
            {/* The Collections banner's frame: 16:10 → 2:1 (phones: tall enough for the words).
                The whole gilded mirror stands at the right, full height, fading into a ground
                painted in its own wall colours; the words sit on the left. */}
            <div className="relative flex flex-col overflow-hidden rounded-[1.75rem] bg-[linear-gradient(100deg,var(--couture-wall-deep)_0%,var(--couture-wall-deep)_30%,var(--couture-wall)_78%,var(--couture-wall)_100%)] sm:aspect-[16/10] sm:flex-row sm:items-center lg:aspect-[16/8]">
              {/* Candle-warm light where the chandelier glows */}
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_38%,color-mix(in_srgb,var(--house-gold-light)_22%,transparent),transparent_55%)]" />
              {/* The mirror: whole and full height on wider screens; filling the card on phones */}
              <div
                className="relative aspect-[4/5] w-full [mask-image:linear-gradient(180deg,black_60%,transparent_100%)] sm:absolute sm:inset-y-0 sm:left-auto sm:w-auto sm:right-[7%] sm:aspect-[736/1308] sm:[mask-image:linear-gradient(90deg,transparent_0%,black_16%,black_84%,transparent_100%),linear-gradient(180deg,black_80%,transparent_100%)] sm:[mask-composite:intersect]"
              >
                <Image
                  src={royalMirror}
                  alt="A gilded rococo mirror on a panelled wall, reflecting a lit crystal chandelier and a palace room"
                  fill
                  sizes="(min-width: 640px) 40vw, 100vw"
                  className="object-cover object-[50%_35%] sm:object-contain"
                />
              </div>
              {/* Phones: a deep gradient so the words read over the mirror */}
              <div className="relative -mt-14 flex w-full flex-col gap-8 px-6 pb-10 sm:mt-0 text-house-ivory sm:w-[58%] sm:pb-0 md:px-14">
                <div className="max-w-xl">
                  <p className="label-caps text-house-gold-light">Style it</p>
                  <h2 className="heading-caps mt-5 text-[clamp(2rem,3.3vw,3.25rem)] leading-[1.05]">
                    Wear {world.shortName} for your occasion
                  </h2>
                  <p className="mt-5 max-w-md text-[1.02rem] leading-relaxed text-house-ivory/85">
                    A stylist to build the look around your day, or a piece made to your measure by the atelier.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/the-style"
                    className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-house-ivory bg-house-ivory px-9 text-house-black transition-colors duration-500 hover:border-house-gold-light hover:bg-house-gold-light"
                  >
                    Reserve your stylist
                  </Link>
                  <Link
                    href="/bespoke"
                    className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-house-ivory/80 px-9 text-house-ivory transition-colors duration-500 hover:bg-house-ivory hover:text-house-black"
                  >
                    Create it to measure
                  </Link>
                </div>
              </div>
            </div>
          </Container>
        </section>
      ) : (
      <section className="pb-24">
        <Container className="flex flex-col items-start justify-between gap-8 border border-world-border p-8 md:flex-row md:items-center md:p-14">
          <div>
            <p className="label-caps text-world-accent">Style it</p>
            <h2 className="mt-3 font-display text-4xl font-light leading-tight">Wear {world.shortName} for your occasion.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/the-style">Reserve your stylist</ButtonLink>
            <ButtonLink href="/bespoke" variant="outline">Create it to measure</ButtonLink>
          </div>
        </Container>
      </section>
      )}
      {/* The Couture ends on its ivory damask, so its next-collection button sits inside it */}
      {royal && <NextCollection current="couture" />}
      </div>
    </>
  );
}
