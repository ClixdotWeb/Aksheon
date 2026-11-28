import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/types";
import type { WorldTheme } from "@/themes/types";
import { photo, WORLD_PHOTO } from "@/lib/media";
import { ShopListing } from "@/components/commerce/ShopListing";
import { Container } from "@/components/ui/Section";
import { DoorHero, doorActionClass } from "../DoorHero";
import { ArtLetters } from "./ArtLetters";
import { ArtMuseum } from "./ArtMuseum";
import galleryBench from "@/public/assets/collections/collection-banner/tble.jpg";
import bannerShell from "@/public/assets/collections/collection-banner/artbaner.jpg";
import letterPhoto from "@/public/assets/collections/collection-banner/thearat1.jpg";

/**
 * The Art — creative, expressive, unconventional, imaginative (CLAUDE.md §3.4): gallery white,
 * saturated colour blocks, pieces presented like exhibited works with a placard each.
 * Laid out like the other designed worlds:
 *
 *   HERO        the world's door, opened (the same entrance as every world).
 *   NOTE        the art of Akshéon: a mounted photograph and a short passage, signed.
 *   MUSEUM      the works along a gallery wall, the one in front largest, a bench before them.
 *   SHOP        the full listing, as The Couture's.
 *   STYLE IT    the banner, in the same frame as the other worlds.
 */

export function ArtWorld({ world, eyebrow, products }: { world: WorldTheme; eyebrow: string; products: Product[] }) {
  const works = products.filter((p) => p.images.front);

  return (
    <div className="overflow-x-clip">
      {/* ── HERO ─────────────────────────────────────────────── */}
      <DoorHero
        photo={photo(WORLD_PHOTO.art)}
        label={world.shortName}
        eyebrow={eyebrow}
        title={world.shortName}
        line="Creative, expressive and unconventional: pieces made like paintings, by hand, one at a time."
        action={
          products.length ? (
            <Link href="#shop" className={doorActionClass}>
              Discover the pieces <span aria-hidden>→</span>
            </Link>
          ) : undefined
        }
      />

      {/* ── THE ART OF AKSHÉON: a mounted photograph and a short passage, signed ── */}
      <ArtLetters
        title="The art of Akshéon"
        image={letterPhoto}
        alt="A sculptural gown of rippling teal organza in fine pleats, on a dress form"
        text="Every piece in The Art begins as a drawing on Akshat Nair's table and is finished by hand: colour laid on in layers, pleats set one by one, embroidery worked slowly until the cloth reads like a canvas. Nothing is printed and nothing is rushed. These are pieces made to be looked at as much as worn."
        signature="Akshat Nair"
      />

      {/* ── THE MUSEUM: the works along a gallery wall, a bench before them ── */}
      <ArtMuseum
        eyebrow={world.shortName}
        bench={galleryBench}
        title="Enjoy the art as you would in a museum"
        works={works.map((p) => ({
          src: p.images.front!.src,
          alt: p.images.front!.alt,
          title: `${p.name}.`,
          caption: `${[p.fabric, p.technique?.toLowerCase()].filter(Boolean).join(", ")}.`,
        }))}
      />

      {/* ── SHOP: the same listing as The Couture ── */}
      <ShopListing title={`Shop ${world.shortName}`} products={products} />

      {/* ── STYLE IT: the banner, in the same frame as the other worlds (inset, rounded,
          16:10 → 2:1). The figure in the shell stands whole at the right under its storm sky;
          the rest of the banner is painted in that sky, deepest on the left where the words sit. */}
      <section className="pb-24 pt-4 md:pb-32">
        <Container>
          <div className="relative flex flex-col overflow-hidden rounded-[1.75rem] bg-[linear-gradient(100deg,var(--art-sky-deep)_0%,var(--art-sky-deep)_28%,var(--art-sky)_70%,var(--art-sky)_100%)] sm:aspect-[16/10] sm:flex-row sm:items-center lg:aspect-[16/8]">
            <div className="relative aspect-[4/5] w-full [mask-image:linear-gradient(180deg,black_60%,transparent_100%)] sm:absolute sm:inset-y-0 sm:left-auto sm:w-auto sm:right-[5%] sm:aspect-[736/981] sm:[mask-image:linear-gradient(90deg,transparent_0%,black_20%,black_86%,transparent_100%),linear-gradient(180deg,black_86%,transparent_100%)] sm:[mask-composite:intersect]">
              <Image src={bannerShell} alt="A figure in a pale green beaded look poses inside a giant white shell, holding a pearl, under a storm-cloud sky" fill unoptimized sizes="(min-width: 640px) 34vw, 100vw" className="object-cover object-[50%_60%]" />
            </div>

            <div className="relative -mt-14 flex w-full flex-col gap-8 px-6 pb-10 sm:mt-0 text-house-ivory sm:w-[58%] sm:pb-0 md:px-14">
              <div className="max-w-xl">
                <p className="label-caps text-house-gold-light">Style it</p>
                <h2 className="heading-caps mt-5 text-[clamp(2rem,3.3vw,3.25rem)] leading-[1.05]">Wear {world.shortName} as your own</h2>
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
    </div>
  );
}
