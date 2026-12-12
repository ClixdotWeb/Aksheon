import Image from "next/image";
import { ButtonLink, Container } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { JourneyPath } from "@/components/house/JourneyPath";
import mono from "@/public/assets/founder/akshat-nair-mono.jpg";
import velvet from "@/public/assets/founder/akshat-nair-velvet.jpg";
import full from "@/public/assets/founder/akshat-nair-full.jpg";

export const metadata = {
  title: "The Founder",
  description: "Akshat Nair, Founder and Creative Director of Akshéon: a journey through cinema, garment export and luxury retail, and the house it became.",
};

/** The house's divider: a gold hairline broken by a small lozenge (the logo's ornament). */
function Ornament({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden className={`flex items-center gap-3 ${className}`}>
      <span className="h-px w-14 bg-current opacity-60" />
      <span className="size-[7px] rotate-45 border border-current" />
      <span className="h-px w-14 bg-current opacity-60" />
    </span>
  );
}

const JOURNEY = [
  { title: "Cinema", line: "Where a garment tells the story.", body: "The intricacies of costume creation, where a garment has to tell a story before a word is spoken." },
  { title: "Garment export", line: "Where every seam is exact.", body: "The precision of production, where every seam is measured, repeated and made to last." },
  { title: "Luxury retail", line: "Where style becomes personal.", body: "The art of understanding individual style, one client and one conversation at a time." },
];

const BELIEFS = ["Contemporary aesthetics", "Refined craftsmanship", "Thoughtful detailing", "Personalised experiences"];

// The Maison: the founder's story (CLAUDE.md §4 /maison, §4.1 "The Designer"). World: house, opening on
// the house black. Motion: one signature per section — the portrait settles, chapters rise in turn,
// the statement's letters arrive, the full-length portrait grows into its frame. Words: Akshat Nair's own.
export default function MaisonPage() {
  return (
    <>
      {/* ── I. The founder ── */}
      <section aria-labelledby="founder" className="relative isolate overflow-hidden bg-house-black text-house-ivory">
        {/* The logo's beam of warm light, from the top right */}
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 size-[44rem] rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--house-gold)_16%,transparent),transparent)]" />
        <div className="grid lg:min-h-[calc(100svh-5.25rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="relative aspect-[4/5] overflow-hidden lg:aspect-auto">
            <Image
              src={mono}
              alt="Akshat Nair in black and white, seated, leaning forward with his hand at his chin, in an embroidered velvet bandhgala and a dark watch"
              fill
              priority
              placeholder="blur"
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="object-cover object-[50%_18%] motion-safe:animate-settle"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-house-black/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-house-black/80" />
            <span aria-hidden className="absolute bottom-6 left-6 font-display text-[0.72rem] uppercase tracking-[0.4em] text-house-gold-light [writing-mode:vertical-rl] rotate-180 max-lg:hidden">
              Akshéon · Est. by Akshat Nair
            </span>
          </div>

          <div className="relative flex flex-col justify-center px-6 py-16 md:px-14 lg:py-24 xl:px-24">
            <p className="label-caps text-[0.7rem] text-house-gold-light motion-safe:animate-rise">The Founder</p>
            <h1 id="founder" className="mt-6 font-display text-[clamp(3.25rem,7.5vw,7.5rem)] font-light leading-[0.95] motion-safe:animate-rise [animation-delay:120ms]">
              Akshat
              <br />
              Nair
            </h1>
            <p className="label-caps mt-7 text-[0.68rem] !tracking-[0.32em] text-house-champagne/80 motion-safe:animate-rise [animation-delay:240ms]">
              Founder &amp; Creative Director, Akshéon
            </p>
            <Ornament className="mt-10 text-house-gold motion-safe:animate-rise [animation-delay:360ms]" />
            <blockquote className="mt-10 max-w-xl font-display text-[clamp(1.45rem,2.3vw,2.1rem)] font-light italic leading-snug text-house-champagne motion-safe:animate-rise [animation-delay:480ms]">
              &ldquo;Every vision begins with a dream, but it takes passion, perseverance and purpose to transform that dream into something meaningful.&rdquo;
            </blockquote>
          </div>
        </div>
      </section>

      {/* ── II. The journey ── */}
      <section aria-labelledby="journey" className="py-24 md:py-36">
        <Container>
          <Reveal className="mx-auto max-w-3xl text-center">
            <p className="rv-rise label-caps text-[0.68rem] text-world-accent">The Journey</p>
            <h2 id="journey" className="rv-rise heading-caps mt-6 text-[clamp(2rem,4vw,3.4rem)] leading-[1.08] text-world-text [--rv-delay:100ms]">
              Shaped by three worlds
            </h2>
            <p className="rv-rise mt-8 text-[1.05rem] leading-[1.85] text-world-muted [--rv-delay:200ms]">
              Akshat Nair is an emerging fashion designer whose creative journey has been shaped by experiences across the film industry, garment export houses and luxury retail.
              Having explored different dimensions of the fashion industry, from the intricacies of costume creation for cinema to the precision of garment production and the art
              of understanding individual style, he has developed a distinctive perspective on design, craftsmanship and self-expression.
            </p>
          </Reveal>

          {/* The journey as a path, drawn as it is scrolled to (components/house/JourneyPath.tsx) */}
          <div className="mx-auto mt-20 max-w-6xl md:mt-28">
            <JourneyPath steps={JOURNEY} />
          </div>

          <Reveal className="mx-auto mt-24 max-w-3xl text-center">
            <Ornament className="rv-rise justify-center text-world-accent" />
            <p className="rv-rise mt-10 font-display text-[clamp(1.5rem,2.6vw,2.15rem)] font-light italic leading-snug text-world-text [--rv-delay:120ms]">
              With a vision that extends beyond conventional fashion, Akshat aspired to create something of his own — a platform where creativity meets individuality,
              craftsmanship meets innovation, and fashion becomes a personal expression rather than simply a trend.
            </p>
          </Reveal>
        </Container>
      </section>

      {/* ── III. The house is born ── */}
      <section aria-labelledby="born" className="relative isolate overflow-hidden bg-house-black text-house-ivory">
        <div className="grid lg:grid-cols-2">
          <div className="relative order-2 flex flex-col justify-center px-6 py-20 md:px-14 lg:order-1 lg:py-32 xl:px-24">
            <Reveal>
              <p className="rv-rise label-caps text-[0.68rem] text-house-gold-light">The Beginning</p>
              <h2 id="born" className="mt-8 font-display text-[clamp(2.6rem,5.2vw,5rem)] font-light leading-[1.02]">
                <SplitText text="That vision gave birth to Akshéon." />
              </h2>
            </Reveal>
          </div>
          <div className="relative order-1 aspect-[4/5] lg:order-2 lg:aspect-auto lg:min-h-[52rem]">
            <Image
              src={velvet}
              alt="Akshat Nair, seated in a brown leather chair, hand at his chin, in a midnight-blue velvet bandhgala embroidered with paisley and sequins"
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover object-[50%_22%]"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-house-black/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-house-black lg:via-transparent lg:to-transparent" />
          </div>
        </div>
      </section>

      {/* ── IV. The creative director ── */}
      <section aria-labelledby="director" className="py-24 md:py-36">
        <Container className="grid items-center gap-16 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-24">
          <Reveal className="flex flex-col">
            <p className="rv-rise label-caps text-[0.68rem] text-world-accent">Founder &amp; Creative Director</p>
            <h2 id="director" className="rv-rise heading-caps mt-6 text-[clamp(2rem,4vw,3.4rem)] leading-[1.08] text-world-text [--rv-delay:100ms]">
              More than a label
            </h2>
            <p className="rv-rise mt-8 max-w-2xl text-[1.05rem] leading-[1.85] text-world-muted [--rv-delay:200ms]">
              As its Founder and Creative Director, Akshat envisions Akshéon as more than a fashion label. It is a creative house built around the belief that every individual
              deserves a style that reflects who they are. Bringing together contemporary aesthetics, refined craftsmanship, thoughtful detailing and personalised experiences, he
              aims to create a space where design has meaning and individuality takes centre stage.
            </p>
            <blockquote className="rv-rise mt-12 border-l border-world-accent pl-8 font-display text-[clamp(1.6rem,2.8vw,2.4rem)] font-light italic leading-snug text-world-text [--rv-delay:300ms]">
              Every individual deserves a style that reflects who they are.
            </blockquote>
            <ul className="rv-rise mt-12 grid gap-x-8 gap-y-4 border-t border-world-border pt-8 sm:grid-cols-2 [--rv-delay:400ms]">
              {BELIEFS.map((b) => (
                <li key={b} className="label-caps flex items-center gap-3 text-[0.64rem] text-world-text">
                  <span aria-hidden className="block size-[6px] rotate-45 border border-world-accent" />
                  {b}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal className="relative mx-auto w-full max-w-md">
            {/* A gilded hairline frame, set off the photograph */}
            <span aria-hidden className="absolute -inset-4 border border-world-accent/40 md:-inset-6" />
            <div className="rv-card relative aspect-[4/7] overflow-hidden bg-world-surface">
              <Image
                src={full}
                alt="Akshat Nair, full length, walking towards the camera in a midnight-blue embroidered velvet bandhgala and black trousers, hands in his pockets"
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 30vw, 90vw"
                className="object-cover object-[50%_30%]"
              />
            </div>
          </Reveal>
        </Container>
      </section>

      {/* ── V. Still unfolding (on the house ivory, so it stands apart from the black footer) ── */}
      <section aria-labelledby="unfolding" className="relative isolate overflow-hidden border-t border-world-border py-28 text-center md:py-40">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-full w-[60rem] -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--house-gold)_12%,transparent),transparent_65%)]" />
        <Container>
          <Reveal className="mx-auto flex max-w-3xl flex-col items-center">
            <Ornament className="rv-rise text-world-accent" />
            <h2 id="unfolding" className="rv-rise label-caps mt-10 text-[0.68rem] text-world-accent [--rv-delay:100ms]">
              Still unfolding
            </h2>
            <p className="rv-rise mt-8 text-[1.08rem] leading-[1.85] text-world-muted [--rv-delay:200ms]">
              His journey is still unfolding, driven by an enduring curiosity to explore, create and redefine possibilities in fashion.
            </p>
            <p className="rv-rise mt-12 font-display text-[clamp(1.7rem,3.2vw,2.75rem)] font-light italic leading-snug text-world-text [--rv-delay:320ms]">
              Akshéon is not just a dream brought to life; it is the beginning of a vision shaped by passion, built with purpose and designed to evolve.
            </p>
            <span className="rv-rise mt-14 bg-[linear-gradient(90deg,var(--house-gold-deep),var(--house-gold),var(--house-gold-deep))] bg-clip-text font-display text-[1.1rem] uppercase tracking-[0.42em] text-transparent [--rv-delay:440ms]">
              Akshat Nair
            </span>
            <div className="rv-rise mt-14 flex flex-wrap justify-center gap-3 [--rv-delay:540ms]">
              <ButtonLink href="/elements">Enter the collections</ButtonLink>
              <ButtonLink href="/contact" variant="outline">
                Request an appointment
              </ButtonLink>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
