import Link from "next/link";
import Image from "next/image";
import artistStudio from "@/public/assets/collections/collection-banner/mkup1.jpg";
import artistWhite from "@/public/assets/collections/collection-banner/mkup2.jpg";

const SPECIALITIES = ["Bridal", "HD & Airbrush", "Editorial", "Evening"] as const;

/** A photograph card on the parchment: rounded, ringed in parchment, softly lifted. */
const card =
  "overflow-hidden rounded-[1rem] bg-house-umber-deep shadow-[0_30px_60px_-24px_color-mix(in_srgb,var(--house-black)_55%,transparent)] ring-[5px] ring-house-parchment";

/**
 * Beauty — the house's makeup artists (CLAUDE.md §6.4), as a full-screen banner in the same
 * parchment and umber as The Art of Being Dressed, so the two read as one pair: the words on
 * the left, an artist at work on the right melting into the parchment, and a second picture
 * laid over its lower corner. Shown second on the BannerStage, which wipes it in
 * (data-wipe-picture settles, data-wipe-rise rises); on its own it is simply still.
 *
 * Phones: the picture inset, the second hung over its lower edge, then the words, centred.
 */
export function BeautyBanner() {
  return (
    <section data-text-static aria-labelledby="home-beauty" className="relative isolate h-full overflow-hidden bg-house-parchment text-house-umber-deep [--c:min(32cqw,11rem)] [--w:min(100cqw-2.5rem,34rem)] max-lg:[container-type:inline-size] lg:h-svh lg:min-h-[640px] lg:[container-type:size]">
      {/* The picture: the right of the banner on desktop, the top on phones */}
      <div className="relative mx-auto mt-5 aspect-[4/5] w-[var(--w)] overflow-hidden lg:absolute lg:mx-0 lg:mt-0 lg:aspect-auto lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[56%] lg:[mask-image:linear-gradient(90deg,transparent,black_24%)]">
        <div data-wipe-picture className="absolute inset-0 will-change-transform">
          <Image
            src={artistWhite}
            alt="A makeup artist with long dark hair sweeping highlighter across a model's cheek, against a white studio wall"
            fill
            unoptimized
            sizes="(min-width: 1024px) 56vw, 100vw"
            className="object-cover object-[50%_32%]"
          />
        </div>
      </div>

      {/* One more artist at work, laid over the picture's lower corner (phones: over its lower-left edge) */}
      <div
        data-wipe-rise
        className={`absolute right-[calc(50%-var(--w)/2+1.25rem)] top-[calc(1.25rem+var(--w)*1.25-var(--c)*0.72)] z-10 aspect-[647/709] w-[var(--c)] max-lg:rounded-none lg:bottom-[8%] lg:right-auto lg:w-[clamp(9rem,15vw,15rem)] lg:left-[44%] lg:top-auto ${card}`}
      >
        {/* The source is a screen capture: oversized so its carousel arrow (right) and dots (bottom) fall outside the card */}
        <div className="absolute left-0 top-0 h-[111.2%] w-[113.6%]">
          <Image src={artistStudio} alt="A makeup artist brushing colour onto a seated model's cheekbone, backlit by a gridded studio window" fill unoptimized sizes="16vw" className="object-cover" />
        </div>
      </div>

      {/* The words: in the same place as The Art of Being Dressed's */}
      <div className="relative flex items-center justify-center px-7 pb-16 pt-24 text-center sm:px-12 lg:h-full lg:text-left lg:w-[calc(54%-12cqh)] lg:justify-center lg:px-[6%] lg:py-12">
        <div className="w-full max-w-[26rem]">
          <p data-wipe-rise className="label-caps text-[0.68rem] text-house-gold-deep [letter-spacing:0.35em]">
            Akshéon · Beauty
          </p>
          <h2 data-wipe-rise id="home-beauty" className="heading-caps mt-5 text-[clamp(2rem,2.9vw,3rem)] leading-[1.06]">
            Makeup, Booked
            <br />
            With Your Look
          </h2>
          <p data-wipe-rise className="mx-auto mt-5 max-w-[21rem] text-[1rem] leading-[1.7] lg:mx-0 lg:max-w-[24rem]">
            The house&apos;s artists work from the piece you will wear, so skin, colour and jewellery are finished as one look: for the day itself, a trial
            before it, or every evening of a wedding.
          </p>

          <ul data-wipe-rise className="mt-7 gap-2.5 border-t border-house-umber-deep/15 pt-6 max-lg:grid max-lg:grid-cols-2 lg:flex lg:flex-wrap">
            {SPECIALITIES.map((s) => (
              <li key={s} className="label-caps rounded-full border border-house-umber-deep/30 px-3.5 py-2 text-[0.6rem]">
                {s}
              </li>
            ))}
          </ul>

          <div data-wipe-rise className="mt-9 flex items-center gap-x-8 gap-y-6 max-lg:flex-col lg:flex-wrap">
            <Link
              href="/the-style#makeup"
              className="label-caps inline-flex min-h-14 items-center justify-center rounded-full border border-house-umber-deep bg-house-umber-deep px-10 text-house-parchment transition-colors duration-500 hover:border-house-gold-deep hover:bg-house-gold-deep"
            >
              Reserve your artist
            </Link>
            <Link href="/the-style" className="underline-link group text-[0.72rem] text-house-umber-deep">
              Stylist and makeup, together
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
