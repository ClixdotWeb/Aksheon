import Image from "next/image";
import { ButtonLink, Container } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { JourneyPath } from "@/components/house/JourneyPath";
import { ArrowIcon, InstagramIcon, LinkedInIcon, MailIcon } from "@/components/ui/Icons";
import mono from "@/public/assets/founder/akshat-nair-mono.jpg";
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

/** Where to find Akshat Nair (links as he gave them, without their tracking). */
const ELSEWHERE = [
  { label: "Instagram", handle: "@akshat.nair_", line: "The atelier, day by day", href: "https://www.instagram.com/akshat.nair_/", Icon: InstagramIcon },
  { label: "LinkedIn", handle: "Akshat Nair", line: "The journey, in full", href: "https://www.linkedin.com/in/akshat-nair-835587360", Icon: LinkedInIcon },
  { label: "Write to him", handle: "theakshat.nair@gmail.com", line: "For collaborations and the press", href: "mailto:theakshat.nair@gmail.com", Icon: MailIcon },
];

/** For search engines: who he is, and where else he is (Person, with sameAs). */
const PERSON = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Akshat Nair",
  jobTitle: "Founder & Creative Director",
  worksFor: { "@type": "Organization", name: "Akshéon" },
  email: "mailto:theakshat.nair@gmail.com",
  sameAs: [ELSEWHERE[0].href, ELSEWHERE[1].href],
};

const FULL_ALT = "Akshat Nair, full length, walking towards the camera in a midnight-blue embroidered velvet bandhgala and black trousers, hands in his pockets";

const JOURNEY = [
  { title: "Cinema", line: "Where a garment tells the story.", body: "The intricacies of costume creation, where a garment has to tell a story before a word is spoken." },
  { title: "Garment export", line: "Where every seam is exact.", body: "The precision of production, where every seam is measured, repeated and made to last." },
  { title: "Luxury retail", line: "Where style becomes personal.", body: "The art of understanding individual style, one client and one conversation at a time." },
];

/** The opening's words rise after the curtain: the delay is set per screen size in --rise-delay, and
 *  given inline because the rise animation's shorthand would otherwise reset it. */
const RISE_DELAY = { animationDelay: "var(--rise-delay)" };


// The Maison: the founder's story (CLAUDE.md §4 /maison, §4.1 "The Designer"). World: house. Told in five
// chapters. Motion, one signature per section:
// the opening portrait parts open like curtains, the journey's path draws itself, the beginning's letters
// arrive, the full-length portrait grows into its frame. Words: Akshat Nair's own.
export default function MaisonPage() {
  return (
    <>
      {/* ── The opening: the portrait parts open from a gold seam down the middle, like curtains.
          Desktop: his name on the left, the whole portrait on the right, over the same photograph
          blurred. Phones: the portrait fills the screen, the name over its foot. ── */}
      <section aria-labelledby="founder" className="relative isolate overflow-hidden bg-house-black text-house-ivory">
        <div className="relative h-[calc(100svh-4.5rem)] max-h-[56rem] min-h-[32rem] lg:h-[calc(100svh-5.25rem+6rem)] lg:max-h-[62rem]">
          <div className="absolute inset-0 overflow-hidden motion-safe:animate-part-open">
            {/* Desktop: either side of the portrait, the same photograph, blurred and dimmed */}
            <Image src={mono} alt="" aria-hidden fill sizes="100vw" className="scale-125 object-cover blur-3xl brightness-[0.5] max-lg:hidden" />
            {/* The portrait: on desktop, large, across most of the right half (in from the screen's edge),
                both sides melting into the blur; filling the screen on phones */}
            <div className="absolute inset-0 lg:left-[42%] lg:right-[3%] lg:[mask-image:linear-gradient(90deg,transparent,black_22%,black_90%,transparent)]">
              <Image
                src={mono}
                alt="Akshat Nair in black and white, seated, leaning forward with his hand at his chin, in an embroidered velvet bandhgala and a dark watch"
                fill
                priority
                placeholder="blur"
                sizes="(min-width: 1024px) 55vw, 100vw"
                className="object-cover object-[50%_18%] motion-safe:animate-settle lg:object-[50%_6%]"
              />
            </div>
          </div>
          {/* The seam it opens from: a gold hairline, drawn down the middle, then gone */}
          <span aria-hidden className="absolute inset-y-0 left-1/2 w-px origin-top bg-house-gold opacity-0 motion-safe:animate-seam" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-house-black via-house-black/30 via-40% to-transparent lg:bg-gradient-to-r lg:from-house-black/75 lg:via-house-black/25 lg:via-50%" />

          <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col px-6 pb-10 lg:inset-y-0 lg:right-1/2 lg:justify-center lg:pb-0 lg:pl-[8vw] lg:pr-0">
            <p className="label-caps text-[0.64rem] text-house-gold-light motion-safe:animate-rise [--rise-delay:300ms] lg:[--rise-delay:1500ms] lg:text-[0.7rem]" style={RISE_DELAY}>The Founder</p>
            <h1 id="founder" className="heading-caps mt-4 text-[clamp(2.6rem,12vw,3.6rem)] leading-[0.98] !tracking-[0.08em] motion-safe:animate-rise [--rise-delay:420ms] lg:[--rise-delay:1650ms] lg:mt-6 lg:text-[clamp(3.75rem,6.8vw,7rem)] lg:!tracking-[0.1em]" style={RISE_DELAY}>
              Akshat <br />
              Nair
            </h1>
            <p className="label-caps mt-5 text-[0.6rem] !tracking-[0.26em] text-house-champagne/85 motion-safe:animate-rise [--rise-delay:540ms] lg:[--rise-delay:1800ms] lg:mt-6 lg:text-[0.68rem] lg:!tracking-[0.34em]" style={RISE_DELAY}>
              Founder &amp; Creative Director, Akshéon
            </p>
          </div>
        </div>
      </section>

      {/* ── The founder, in his own line ── */}
      <section className=" py-16 text-center md:py-32">
        <Container>
          <Reveal className="mx-auto flex max-w-3xl flex-col items-center">
            <Ornament className="rv-rise text-world-accent" />
            <blockquote className="rv-rise mt-10 font-display text-[clamp(1.6rem,3.4vw,3rem)] font-light italic leading-snug text-world-text [--rv-delay:120ms]">
              &ldquo;Every vision begins with a dream, but it takes passion, perseverance and purpose to transform that dream into something meaningful.&rdquo;
            </blockquote>
            <span className="rv-rise mt-10 bg-[linear-gradient(90deg,var(--house-gold-deep),var(--house-gold),var(--house-gold-deep))] bg-clip-text font-display text-[1rem] uppercase tracking-[0.42em] text-transparent [--rv-delay:240ms]">
              Akshat Nair
            </span>
          </Reveal>
        </Container>
      </section>

      {/* ── II. The journey ── */}
      <section aria-labelledby="journey" className=" border-t border-world-border py-16 md:py-36">
        <Container>
          <Reveal className="mx-auto max-w-3xl text-center">
            <p className="rv-rise label-caps text-[0.68rem] text-world-accent">The Journey</p>
            <h2 id="journey" className="rv-rise heading-caps mt-6 text-[clamp(2rem,4vw,3.4rem)] leading-[1.08] text-world-text [--rv-delay:100ms]">
              Shaped by three worlds
            </h2>
            {/* Phones: the same, said more briefly */}
            <p className="rv-rise mt-6 text-[1rem] leading-[1.8] text-world-muted [--rv-delay:200ms] md:hidden">
              Akshat Nair is an emerging fashion designer shaped by cinema, garment export and luxury retail. From costume creation to precise production and personal
              style, he has developed a distinctive perspective on design, craftsmanship and self-expression.
            </p>
            <p className="rv-rise mt-8 text-[1.05rem] leading-[1.85] text-world-muted [--rv-delay:200ms] max-md:hidden">
              Akshat Nair is an emerging fashion designer whose creative journey has been shaped by experiences across the film industry, garment export houses and luxury retail.
              Having explored different dimensions of the fashion industry, from the intricacies of costume creation for cinema to the precision of garment production and the art
              of understanding individual style, he has developed a distinctive perspective on design, craftsmanship and self-expression.
            </p>
          </Reveal>

          {/* The journey as a path, drawn as it is scrolled to (components/house/JourneyPath.tsx) */}
          <div className="mx-auto mt-14 max-w-6xl md:mt-28">
            <JourneyPath steps={JOURNEY} />
          </div>
        </Container>
      </section>

      {/* ── III. The beginning: one line, set apart in large type on the house black ── */}
      <section aria-labelledby="born" className="relative isolate overflow-hidden bg-house-black py-28 text-center text-house-ivory md:py-44">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-[48rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--house-gold)_14%,transparent),transparent)]" />
        <Container>
          <Reveal className="mx-auto flex max-w-5xl flex-col items-center">
            <p className="rv-rise label-caps text-[0.66rem] text-house-gold-light">The Beginning</p>
            <h2 id="born" className="mt-8 font-display text-[clamp(2.4rem,7vw,6.5rem)] font-light leading-[1.02]">
              <SplitText text="That vision gave birth to Akshéon." />
            </h2>
            <Ornament className="rv-rise mt-12 text-house-gold [--rv-delay:600ms]" />
          </Reveal>
        </Container>
      </section>

      {/* ── IV. The creative director ── */}
      <section aria-labelledby="director" className=" py-16 md:py-36">
        <Container className="grid items-center gap-14 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-24">
          <Reveal className="flex flex-col">
            <p className="rv-rise label-caps text-[0.68rem] text-world-accent">Founder &amp; Creative Director</p>
            <h2 id="director" className="rv-rise heading-caps mt-6 text-[clamp(2rem,4vw,3.4rem)] leading-[1.08] text-world-text [--rv-delay:100ms]">
              More than a label
            </h2>
            {/* Phones: the same, said more briefly (the belief follows, as the quote) */}
            <p className="rv-rise mt-6 text-[1rem] leading-[1.8] text-world-muted [--rv-delay:200ms] md:hidden">
              As Founder and Creative Director, Akshat sees Akshéon as more than a fashion label: a creative house where contemporary aesthetics, refined craftsmanship and
              personalised experiences meet, and individuality takes centre stage.
            </p>
            {/* Phones: the full-length portrait here, between his words and his belief (on larger screens it stands beside them) */}
            <div className="rv-rise relative mx-auto mt-12 w-[88%] max-w-md [--rv-delay:250ms] md:hidden">
              <span aria-hidden className="absolute -inset-4 border border-world-accent/40" />
              <div className="relative aspect-[4/7] overflow-hidden bg-world-surface">
                <Image src={full} alt={FULL_ALT} fill placeholder="blur" sizes="90vw" className="object-cover object-[50%_30%]" />
              </div>
            </div>
            <p className="rv-rise mt-8 max-w-2xl text-[1.05rem] leading-[1.85] text-world-muted [--rv-delay:200ms] max-md:hidden">
              As its Founder and Creative Director, Akshat envisions Akshéon as more than a fashion label. It is a creative house built around the belief that every individual
              deserves a style that reflects who they are. Bringing together contemporary aesthetics, refined craftsmanship, thoughtful detailing and personalised experiences, he
              aims to create a space where design has meaning and individuality takes centre stage.
            </p>
            <blockquote className="rv-rise mt-14 border-l border-world-accent pl-6 font-display text-[clamp(1.45rem,2.8vw,2.4rem)] md:mt-12 md:pl-8 font-light italic leading-snug text-world-text [--rv-delay:300ms]">
              Every individual deserves a style that reflects who they are.
            </blockquote>
            <div className="rv-rise mt-10 flex flex-col gap-3 border-t border-world-border pt-10 sm:flex-row sm:flex-wrap md:mt-12 [--rv-delay:400ms]">
              <ButtonLink href="/elements" className="max-sm:px-6">Enter the collections</ButtonLink>
              <ButtonLink href="/contact" variant="outline" className="max-sm:px-6">
                Request an appointment
              </ButtonLink>
            </div>
          </Reveal>
          <Reveal className="relative mx-auto w-[88%] max-w-md max-md:hidden sm:w-full">
            {/* A gilded hairline frame, set off the photograph */}
            <span aria-hidden className="absolute -inset-4 border border-world-accent/40 md:-inset-6" />
            <div className="rv-card relative aspect-[4/7] overflow-hidden bg-world-surface">
              <Image
                src={full}
                alt={FULL_ALT}
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 30vw, 90vw"
                className="object-cover object-[50%_30%]"
              />
            </div>
          </Reveal>
        </Container>
      </section>

      {/* ── V. In conversation: where to find him. On the page's ivory, after the black of the beginning: three doors,
          each with its mark, its name and its handle; the arrow leans in on hover. ── */}
      <section aria-labelledby="elsewhere" className="border-t border-world-border py-16 md:py-36">
        <Container>
          <Reveal className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <p className="rv-rise label-caps text-[0.68rem] text-world-accent">In Conversation</p>
            <h2 id="elsewhere" className="rv-rise heading-caps mt-6 text-[clamp(2rem,4vw,3.4rem)] leading-[1.08] text-world-text [--rv-delay:100ms]">
              Follow the journey
            </h2>
            <p className="rv-rise mt-6 max-w-xl text-[1rem] leading-[1.8] text-world-muted [--rv-delay:200ms]">
              Sketches, fittings and the making of each collection, shared by Akshat himself. For collaborations, the press, or simply to say hello, write to him directly.
            </p>
            <Ornament className="rv-rise mt-10 text-world-accent [--rv-delay:300ms]" />
          </Reveal>

          <Reveal className="mx-auto mt-14 max-w-5xl md:mt-20">
            <ul className="grid border-y border-world-border md:grid-cols-3">
              {ELSEWHERE.map(({ label, handle, line, href, Icon }, i) => (
                <li key={label} className="rv-rise border-world-border max-md:[&:not(:first-child)]:border-t md:[&:not(:first-child)]:border-l" style={{ ["--rv-delay" as string]: `${i * 120}ms` }}>
                  <a
                    href={href}
                    {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer me" } : {})}
                    className="group flex h-full items-center gap-5 px-2 py-8 outline-none transition-colors duration-500 hover:bg-world-surface focus-visible:bg-world-surface md:flex-col md:items-center md:gap-0 md:px-8 md:py-14 md:text-center"
                  >
                    <span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-world-accent/50 text-[1.3rem] text-world-accent transition-colors duration-500 group-hover:border-world-text group-hover:bg-world-text group-hover:text-world-bg md:size-16 md:text-[1.45rem]">
                      <Icon />
                    </span>
                    <span className="min-w-0 flex-1 md:mt-7 md:flex-none">
                      <span className="label-caps block text-[0.6rem] text-world-accent">{label}</span>
                      <span className="mt-2 block break-words font-display text-[clamp(1.2rem,2vw,1.55rem)] font-light leading-snug text-world-text">{handle}</span>
                      <span className="mt-1.5 block text-[0.88rem] text-world-muted">{line}</span>
                    </span>
                    <span aria-hidden className="shrink-0 text-[1.1rem] text-world-accent transition-transform duration-500 group-hover:translate-x-1.5 md:mt-8">
                      <ArrowIcon />
                    </span>
                    {href.startsWith("http") && <span className="sr-only"> (opens in a new tab)</span>}
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>
        </Container>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }} />
      </section>
    </>
  );
}
