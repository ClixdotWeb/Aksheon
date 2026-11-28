import Image from "next/image";
import type { Product } from "@/lib/types";
import type { WorldTheme } from "@/themes/types";
import { photo, WORLD_PHOTO } from "@/lib/media";
import { ShopListing } from "@/components/commerce/ShopListing";
import { fitLookbook } from "@/lib/seed/fit-lookbook";
import { EditRail } from "./EditRail";
import { FitEditorial } from "./FitEditorial";
import { MagneticLink } from "./Interactive";
import studio from "@/public/assets/collections/collection-banner/thefitbanner.jpg";
import { OrbitCarousel } from "./OrbitCarousel";
import { DoorHero, doorActionClass } from "../DoorHero";

/**
 * The Fit — young, energetic, confident, effortless (CLAUDE.md §3.2), set in the house's
 * voice like The Couture: serif capitals over small spaced capitals, ivory, graphite and a
 * deep-gold accent (no electric colour).
 *
 *   HERO      the full-screen studio portrait, its title centred (as on the Collections door).
 *   ORBIT     the pieces circling what the page is about; scrolling dives into its centre.
 *   EDIT      a horizontal rail of the pieces, on white.
 *   SHOP      the full listing.
 *   CALLOUT   a graphite field: dressed for Monday, and Friday night.
 */
export function FitWorld({
  world,
  eyebrow,
  products,
  categories,
}: {
  world: WorldTheme;
  eyebrow: string;
  products: Product[];
  categories: string[];
}) {
  const hero = photo(WORLD_PHOTO.fit);

  return (
    <div className="overflow-x-clip">

      {/* ── HERO: the studio portrait, full screen; the nav floats over it ─────── */}
      <DoorHero
        photo={hero}
        label={world.shortName}
        eyebrow={eyebrow}
        title={world.shortName}
        line="Young, confident and effortless: sharp tailoring and easy pieces made for every day."
        action={
          <MagneticLink href="#shop" className={doorActionClass}>
            Shop The Fit
          </MagneticLink>
        }
      />

      {/* ── ORBIT: the pieces circle what the page is about; scrolling dives into
          the centre until the screen is white, and The Edit follows on white ── */}
      <OrbitCarousel
        eyebrow={world.shortName}
        caption="Young, energetic, confident and effortless."
        items={products
          .filter((p) => p.images.front)
          .slice(0, 8)
          .map((p) => ({
            src: p.images.front!.src,
            alt: p.images.front!.alt,
            name: p.name,
            href: `/product/${p.slug}`,
          }))}
      />

      {/* ── THE EDIT: the folded lookbook (on white at the top, continuing the dive) ── */}
      <EditRail looks={fitLookbook} />

      {/* ── EDITORIAL: two pictures set off-grid, the house name and a short credo ── */}
      <FitEditorial />


      {/* ── SHOP ─────────────────────────────────────────────── */}
      <ShopListing title={`Shop ${world.shortName}`} chips={categories} products={products} />

      {/* ── CALLOUT ──────────────────────────────────────────── */}
      {/* The banner: the same frame as The Couture's (inset, rounded, 2:1). The photograph stands
          whole at the right; the rest of the banner is painted in its studio — the grey wall
          and the floor meeting at the same horizon (72%) — so it reads as one quiet room. */}
      <section className="mx-auto max-w-[1440px] px-5 pb-24 md:px-10 md:pb-32">
        {/* Phones: the photograph first, fading into its own wall colour, the words beneath */}
        <div className="relative flex flex-col overflow-hidden rounded-[1.75rem] bg-[var(--fit-wall-top)] md:block md:aspect-[16/8] md:bg-[linear-gradient(180deg,var(--fit-wall-top)_0%,var(--fit-wall)_40%,var(--fit-wall-low)_71.9%,var(--fit-floor)_72.1%,var(--fit-floor-deep)_100%)]">
          {/* The photograph: whole, full height on desktop; its left edge melts into the room */}
          <div className="relative order-1 aspect-[4/5] w-full [mask-image:linear-gradient(180deg,black_60%,transparent_100%)] md:aspect-[736/1103] md:absolute md:inset-y-0 md:right-0 md:w-auto md:[mask-image:linear-gradient(90deg,transparent,black_24%)]">
            <Image
              src={studio}
              alt="A black pin-dot blazer draped over a chrome chair in a quiet grey studio"
              fill
              sizes="(min-width: 768px) 34vw, 100vw"
              className="object-cover object-[50%_72%]"
            />
          </div>

          {/* The words, on the wall */}
          <div className="relative order-2 -mt-6 flex flex-col justify-center px-7 pb-10 pt-0 text-world-text md:mt-0 md:absolute md:left-0 md:top-0 md:h-[72%] md:w-[58%] md:px-16 md:py-0">
            <p className="label-caps text-world-accent">Style it</p>
            <h2 className="heading-caps mt-5 text-[clamp(2rem,3.4vw,3.4rem)] leading-[1.04]">
              Dressed for Monday.
              <br />
              And Friday night.
            </h2>
            <p className="mt-5 max-w-md text-[1rem] leading-relaxed text-world-text/75">
              A stylist to put your week together, or a piece cut to your measure.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <MagneticLink
                href="/the-style"
                className="label-caps inline-flex min-h-14 items-center rounded-full border border-world-text bg-world-text px-9 text-world-bg transition-colors duration-500 hover:border-world-accent hover:bg-world-accent"
              >
                Book a stylist
              </MagneticLink>
              <MagneticLink
                href="/bespoke"
                className="label-caps inline-flex min-h-14 items-center rounded-full border border-world-text/70 px-9 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg"
              >
                Make it to measure
              </MagneticLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
