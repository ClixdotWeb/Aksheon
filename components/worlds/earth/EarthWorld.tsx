import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/types";
import type { WorldTheme } from "@/themes/types";
import { ShopListing } from "@/components/commerce/ShopListing";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { DoorHero } from "../DoorHero";
import { WindBranch } from "./WindBranch";
import { EarthStack } from "./EarthStack";
import lookBoots from "@/public/assets/collections/collection-banner/earthb1.jpg";
import lookGown from "@/public/assets/collections/collection-banner/erthn1.jpg";
import lookSuit from "@/public/assets/collections/collection-banner/erthn2.jpg";
import lookMoss from "@/public/assets/collections/collection-banner/erthn3.jpg";
import heroGarden from "@/public/assets/collections/collection-banner/erth.jpg";
import studioGown from "@/public/assets/collections/collection-banner/earthbanner.jpg";
import { Container } from "@/components/ui/Section";

/** The Earth's statement, ahead of its script words ("the land" … "with it."). */
const STATEMENT = "Cloth that begins in the field: spun, dyed and woven slowly by hand, so it carries";

/**
 * The Earth — natural, peaceful, authentic, grounded (CLAUDE.md §3.3), in the client's
 * references: handmade cream paper, sage line ornament, an olive studio ground, the antique
 * gold of a wax seal, and one script word where a voice is needed.
 *
 *   HERO       the world's door, opened (the same entrance as The Couture and The Fit).
 *   STATEMENT  a quiet editorial band: a label, a note, and one sentence with a script word.
 *   BRANCH     the season's pieces on a branch, moving like cloth when the cursor passes.
 *   SLIDES     four looks as editorial cards, rising one over the next as you scroll.
 *   SHOP       the full listing.
 *   STYLE IT   the banner, in the same frame as the other worlds.
 *
 * Motion: breathing and slow (rises and a drawn frame, 1.1–2.4s), transform and opacity only.
 */
export function EarthWorld({
  world,
  eyebrow,
  products,
}: {
  world: WorldTheme;
  eyebrow: string;
  products: Product[];
}) {
  return (
    <div className="overflow-x-clip">
      {/* ── HERO ─────────────────────────────────────────────── */}
      <DoorHero
        photo={{ src: heroGarden.src, alt: "A rope swing hanging before a wall of ferns, palms and moss on a patch of grass, lit softly in a dark studio" }}
        position="50% 58%"
        original
        label={world.shortName}
        eyebrow={eyebrow}
        title={world.shortName}
        line="Natural, peaceful and grounded: cloth woven slowly, by hand, from the land."
      />

      {/* ── STATEMENT: a label, a note, one sentence ─────────── */}
      <section aria-labelledby="earth-statement" className="bg-world-surface py-24 md:py-36">
        {/* The words rise letter by letter as the section comes into view, as on the home
            page's "The Season's Edit" (Reveal + SplitText) */}
        <Reveal className="mx-auto flex max-w-[1440px] flex-col items-center px-5 text-center md:px-10">
          <p className="label-caps text-world-accent">
            <SplitText text={world.shortName} />
          </p>
          <h2 id="earth-statement" className="mt-8 max-w-[52rem] font-display text-[clamp(1.7rem,3.1vw,2.75rem)] font-light leading-[1.3] text-world-text">
            <SplitText text={STATEMENT} step={14} delay={200} />{" "}
            <span className="whitespace-nowrap font-script text-[1.25em] leading-none text-world-accent">
              <SplitText text="the land" step={45} delay={200 + STATEMENT.length * 14} />
            </span>{" "}
            <SplitText text="with it." step={14} delay={560 + STATEMENT.length * 14} />
          </h2>
        </Reveal>
      </section>

      {/* ── THE BRANCH: the pieces hung in the open air; hover one and the wind gets up ── */}
      <WindBranch />

      {/* ── THE SLIDES: four looks, each an editorial card on its photograph, rising one over the next ── */}
      <EarthStack
        label="Four looks from The Earth"
        slides={[
          {
            image: lookBoots,
            alt: "A green lace top with deep bell sleeves, a leopard-print chiffon skirt with a cocoa yoke, and tall brown buckled boots",
            backdrop: "50% 38%",
            look: "50% 38%",
            detail: "50% 86%",
            zoom: 1.7,
            line: "Lace that remembers the forest floor.",
          },
          {
            image: lookGown,
            alt: "A draped gown in olive satin and ivory chiffon with gold leaf clasps at the shoulder and waist",
            backdrop: "50% 30%",
            look: "50% 40%",
            detail: "63% 52%",
            zoom: 2.4,
            line: "Olive silk, poured like evening light.",
          },
          {
            image: lookSuit,
            alt: "A loose sage linen suit with a gold leaf brooch on the lapel, between tall hedges",
            backdrop: "50% 28%",
            look: "50% 45%",
            detail: "58% 44%",
            zoom: 2.6,
            line: "Linen, worn loose between the hedgerows.",
          },
          {
            image: lookMoss,
            alt: "A strapless dress of living moss and leaf-printed silk on a dress form",
            backdrop: "50% 42%",
            look: "50% 55%",
            detail: "50% 40%",
            zoom: 2,
            line: "A dress grown, not made.",
          },
        ]}
      />

      {/* ── SHOP ─────────────────────────────────────────────── */}
      <ShopListing
        title={`Shop ${world.shortName}`}
        products={products}
        chips={[
          { label: "Women", genders: ["women"] },
          { label: "Men", genders: ["men"] },
        ]}
      />

      {/* ── STYLE IT: the banner, in the same frame as The Couture's and The Fit's (inset, rounded,
          16:10 → 2:1). The moss gown stands whole at the right, full height, melting into a ground
          painted in its own studio's colours, deeper on the left where the words sit. */}
      <section className="pb-24 pt-4 md:pb-32">
        <Container>
          <div className="relative flex flex-col overflow-hidden rounded-[1.75rem] bg-[linear-gradient(100deg,var(--earth-studio-deep)_0%,var(--earth-studio-deep)_26%,var(--earth-studio)_74%,var(--earth-studio)_100%)] sm:aspect-[16/10] sm:flex-row sm:items-center lg:aspect-[16/8]">
            <div className="relative aspect-[4/5] w-full [mask-image:linear-gradient(180deg,black_60%,transparent_100%)] sm:absolute sm:inset-y-0 sm:left-auto sm:w-auto sm:right-[6%] sm:aspect-[736/1104] sm:[mask-image:linear-gradient(90deg,transparent_0%,black_18%,black_86%,transparent_100%),linear-gradient(180deg,black_82%,transparent_100%)] sm:[mask-composite:intersect]">
              <Image
                src={studioGown}
                alt="A sculptural gown of moss-green organza and trailing fronds on a dress form, in a pale panelled room"
                fill
                unoptimized
                sizes="(min-width: 640px) 34vw, 100vw"
                className="object-cover object-[50%_30%] sm:object-contain"
              />
            </div>

            <div className="relative -mt-14 flex w-full flex-col gap-8 px-6 pb-10 sm:mt-0 text-earth-paper sm:w-[58%] sm:pb-0 md:px-14">
              <div className="max-w-xl">
                <p className="label-caps text-earth-seal-light">Style it</p>
                <h2 className="heading-caps mt-5 text-[clamp(2rem,3.3vw,3.25rem)] leading-[1.05]">Wear {world.shortName}, your way</h2>
                <p className="mt-5 max-w-md text-[1.02rem] leading-relaxed text-earth-paper/85">
                  A stylist to build the look around your day, or a piece made to your measure by the atelier.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/the-style"
                  className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-earth-paper bg-earth-paper px-9 text-earth-studio-deep transition-colors duration-700 hover:border-earth-seal-light hover:bg-earth-seal-light"
                >
                  Reserve your stylist
                </Link>
                <Link
                  href="/bespoke"
                  className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-earth-paper/80 px-9 text-earth-paper transition-colors duration-700 hover:bg-earth-paper hover:text-earth-studio-deep"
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
