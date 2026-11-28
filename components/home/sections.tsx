import Link from "next/link";
import type { Product } from "@/lib/types";
import { Media } from "@/components/ui/Media";
import { ButtonLink, Container, SectionHeading, TextLink } from "@/components/ui/Section";
import { RunwaySlider } from "@/components/commerce/RunwaySlider";
import { formatINR } from "@/lib/format";
import { WorldScope } from "@/components/worlds/WorldScope";
import { Signature } from "@/components/house/Signature";
import type { PhotoKey } from "@/lib/media";
import { ArrowIcon } from "@/components/ui/Icons";
import { Reveal } from "@/components/motion/Reveal";
import Image from "next/image";
import galleryBanner from "@/public/assets/collections/gallery-banner.jpg";
import { SplitText } from "@/components/motion/SplitText";

/** One vertical rhythm for every home section: equal padding above and below. */
const space = "py-14 md:py-20";

/** The statement the opening sequence lands on (replica/recon.md S06). */
export function HeritageStatement() {
  return (
    <section className="relative overflow-hidden bg-world-bg">
      <Media
        label=""
        src="gold-embroidery-dark"
        sizes="100vw"
        className="absolute inset-0 opacity-[0.07] [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)]"
      />
      <Reveal className="relative mx-auto flex w-full max-w-[1440px] flex-col items-center px-5 py-14 text-center md:px-10 md:py-20">
        <span aria-hidden className="flex items-center gap-3 text-world-accent-alt">
          <span className="h-px w-12 bg-current" />
          <span className="size-1.5 rotate-45 bg-current" />
          <span className="h-px w-12 bg-current" />
        </span>
        <h2 className="heading-caps mt-8 text-[clamp(2.25rem,5vw,4.25rem)] text-world-text">
          <SplitText text={"Heritage,\nworn beautifully."} />
        </h2>
        <p className="mt-8 max-w-xl text-[0.975rem] leading-relaxed text-world-muted">
          <SplitText
            by="words"
            delay={650}
            text="Every Akshéon piece begins as a sketch and ends in the atelier: woven, embroidered and finished by hand, slowly, to be kept for a lifetime."
          />
        </p>
      </Reveal>
    </section>
  );
}

/** Curated this season — four category tiles. */
export function CuratedSeason() {
  const tiles: { label: string; media: string; photo: PhotoKey; href: string }[] = [
    { label: "Sarees", media: "Silk saree with gold jewellery", photo: "green-silk-saree", href: "/shop" },
    { label: "Lehengas", media: "Embroidered lehenga", photo: "blush-lehenga", href: "/shop" },
    { label: "Menswear", media: "Embroidered sherwani", photo: "white-sherwani-turban", href: "/shop" },
    { label: "Accessories", media: "Kundan jewellery", photo: "kundan-portrait", href: "/shop" },
  ];
  return (
    <section className={space}>
      <Container>
        <SectionHeading
          title="The Season’s Edit"
          intro="Ivory silk and woven gold, in the silhouettes we return to every season."
        />
      </Container>

      {/* Edge to edge: four tall frames, hairline gaps, the name set on the image. */}
      {/* Cards grow from their top-left corner in a stagger; each label then types in. */}
      <Reveal as="ul" threshold={0.15} className="mt-14 grid grid-cols-2 gap-1.5 md:mt-16 lg:grid-cols-4">
        {tiles.map((t, i) => (
          <li key={t.label} className="rv-card" style={{ ["--i" as string]: i }}>
            <Link href={t.href} className="group relative block overflow-hidden">
              <Media
                label={t.media}
                src={t.photo}
                position="top"
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="aspect-[2/3] transition-transform duration-[1200ms] ease-world group-hover:scale-[1.04]"
              />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-house-black/60 to-transparent" />
              <span className="absolute inset-x-0 bottom-[9%] text-center font-sans text-[clamp(0.95rem,1.7vw,1.6rem)] uppercase tracking-[0.18em] text-house-ivory">
                <SplitText text={t.label} step={45} delay={i * 170 + 650} />
              </span>
            </Link>
          </li>
        ))}
      </Reveal>
    </section>
  );
}

/**
 * The Collections — an inset, rounded banner (the gallery hall) with the heading,
 * line and invitation set on the image.
 */
export function FiveWorlds() {
  return (
    <section className={space}>
      <Container>
        <div className="relative flex aspect-[4/5] items-end overflow-hidden rounded-[1.75rem] sm:aspect-[16/10] lg:aspect-[16/8]">
          <Image
            src={galleryBanner}
            alt="A visitor alone in a vaulted gallery, facing a wall of framed paintings"
            fill
            sizes="(min-width: 1440px) 1360px, 100vw"
            className="object-cover object-[50%_45%]"
          />
          <div aria-hidden className="absolute inset-0 bg-house-black/20" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-4/5 bg-gradient-to-t from-house-black/85 via-house-black/35 to-transparent" />
          <Reveal className="relative w-full px-6 pb-12 text-center text-house-ivory md:px-16 md:pb-16">
            <p className="label-caps text-house-gold-light">Five worlds · One house</p>
            <h2 className="heading-caps mt-5 text-[clamp(2.5rem,6vw,5.25rem)]">
              <SplitText text="The Collections" />
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[1.02rem] leading-relaxed text-house-ivory/85">
              <SplitText
                by="words"
                delay={520}
                text="Step through each door into a world of its own, with its own colours, its own mood and its own way of dressing."
              />
            </p>
            <Link
              href="/elements"
              className="label-caps mt-9 inline-flex min-h-14 items-center justify-center gap-3 rounded-full border border-house-ivory/80 px-10 text-house-ivory transition-colors duration-500 hover:bg-house-ivory hover:text-house-black"
            >
              Explore the Collections
              <ArrowIcon className="text-sm" />
            </Link>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
export function NewArrivals({ products }: { products: Product[] }) {
  return (
    <section className={space}>
      <Container>
        <SectionHeading align="left" title="New arrivals" action={{ href: "/shop", label: "View all" }} />
      </Container>
      {/* Full width so the edge slivers reach the viewport edges. */}
      <div className="mt-8">
        <RunwaySlider
          label="New arrivals"
          items={products.map((p) => ({
            id: p.id,
            image: p.images.front ?? { src: "", alt: p.name },
            caption: p.name,
            detail: formatINR(p.price),
            href: `/product/${p.slug}`,
          }))}
        />
      </div>
    </section>
  );
}

/** The Custom Fit process — four movements. */
export function CustomFitProcess() {
  const steps = [
    { title: "Consultation", body: "In an atelier or online, with the design team." },
    { title: "Measurements", body: "Taken in person, by video, or guided at home." },
    { title: "Design & craft", body: "Fabric, motif and embroidery, with progress shared in your account." },
    { title: "Delivery", body: "A final fitting, then your piece arrives." },
  ];
  return (
    <section className={space}>
      <Container>
        <SectionHeading eyebrow="Custom Fit" title="Made for one" intro="A piece cut to your measure, in four movements." />
        <ol className="mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t border-world-text pt-6">
              <span className="font-display text-5xl font-light text-world-accent">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 font-display text-3xl font-light">{s.title}</h3>
              <p className="mt-2 text-[0.9375rem] text-world-muted">{s.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-16 text-center">
          <ButtonLink href="/bespoke">Begin your piece</ButtonLink>
        </div>
      </Container>
    </section>
  );
}

/** Styling and Beauty — two invitations. */
/**
 * Beauty — the house's makeup artists, given a section of their own: a large portrait with a
 * close detail laid over its corner, and beside it the invitation, the specialities and a
 * booking button (CLAUDE.md §6.4). Images rise in; transform and opacity only.
 */
export function BeautyFeature() {
  const specialities = ["Bridal", "HD & airbrush", "Editorial", "Evening"];
  return (
    <section className={space}>
      <WorldScope element="couture" as="div">
        <Container className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
          {/* The pictures: the artist at work, and a close detail overlapping its corner */}
          <Reveal className="relative pb-16 pr-10 sm:pb-20 sm:pr-16">
            <div className="rv-rise relative aspect-[4/5] overflow-hidden rounded-[1.25rem]">
              <Media label="A makeup artist at work" src="makeup-eye" sizes="(min-width: 1024px) 45vw, 90vw" className="absolute inset-0" />
            </div>
            <div className="rv-rise absolute bottom-0 right-0 aspect-[3/4] w-[42%] overflow-hidden rounded-[1rem] shadow-[0_30px_60px_-24px_color-mix(in_srgb,var(--house-black)_55%,transparent)] ring-[6px] ring-world-bg [--rv-delay:250ms]">
              <Media label="The finished look" src="glow-portrait" sizes="(min-width: 1024px) 20vw, 40vw" className="absolute inset-0" />
            </div>
          </Reveal>

          <Reveal className="flex flex-col">
            <p className="rv-rise label-caps text-world-accent">Beauty</p>
            <h2 className="rv-rise heading-caps mt-5 text-[clamp(2.2rem,4vw,3.6rem)] leading-[1.04] text-world-text [--rv-delay:100ms]">
              Makeup, booked with your look
            </h2>
            <p className="rv-rise mt-6 max-w-[30rem] text-[1.02rem] leading-[1.75] text-world-muted [--rv-delay:200ms]">
              The house&apos;s artists work from the piece you will wear, so skin, colour and jewellery are finished as one look. Choose an artist in your city for
              the day itself, a trial before it, or every evening of a wedding.
            </p>
            <ul className="rv-rise mt-8 flex flex-wrap gap-2.5 [--rv-delay:300ms]">
              {specialities.map((s) => (
                <li key={s} className="label-caps rounded-full border border-world-border px-4 py-2 text-[0.62rem] text-world-text">
                  {s}
                </li>
              ))}
            </ul>
            <div className="rv-rise mt-10 flex flex-wrap items-center gap-x-8 gap-y-5 [--rv-delay:400ms]">
              <ButtonLink href="/beauty">Reserve your artist</ButtonLink>
              <TextLink href="/beauty">Stylist and makeup, together</TextLink>
            </div>
          </Reveal>
        </Container>
      </WorldScope>
    </section>
  );
}

export function Designer() {
  return (
    <section className={space}>
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        {/* The atelier stands in until a real portrait of Akshat Nair is supplied. */}
        <Media label="The atelier" src="atelier-cutting" sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-[4/5]" />
        <div className="flex flex-col gap-7">
          <p className="label-caps text-world-accent">The Designer</p>
          <Reveal>
            <h2 className="heading-caps text-[clamp(2rem,4vw,3.25rem)] text-world-text">
              <SplitText text="Akshat Nair" />
            </h2>
          </Reveal>
          {/* TODO: have the client confirm or replace these words with Akshat Nair's own (CLAUDE.md §12). */}
          <div className="flex flex-col gap-5 text-[1.02rem] leading-[1.8] text-world-muted">
            <p>
              Every piece begins as a drawing on Akshat Nair&apos;s table, before a thread is chosen. The work starts from India&apos;s own cloth (kasavu ivory, gold zari, handloom
              silk) and with the patience of the craftspeople who weave and embroider it.
            </p>
            <p>
              From that ground Akshat Nair has built a house of five worlds: the ceremony of The Couture, the ease of The Fit, the quiet of The Earth, the colour of The
              Art and the precision of The Future. Each has its own way of dressing; every piece is finished by hand in the atelier.
            </p>
            <p className="font-display text-[1.3rem] italic leading-snug text-world-text">
              The first collection, Swarnamayura, the golden peacock, set the tone: India&apos;s heritage, presented like a museum treasure.
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-world-border pt-6">
            {["Five worlds", "Drawn by hand", "Finished in the atelier"].map((t) => (
              <li key={t} className="label-caps flex items-center gap-3 text-[0.64rem] text-world-text">
                <span aria-hidden className="block size-[6px] rotate-45 border border-world-accent" />
                {t}
              </li>
            ))}
          </ul>
          <Signature />
        </div>
      </Container>
    </section>
  );
}
