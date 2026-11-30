import Link from "next/link";
import type { Product } from "@/lib/types";
import { Media } from "@/components/ui/Media";
import { ButtonLink, Container, SectionHeading } from "@/components/ui/Section";
import { RunwaySlider } from "@/components/commerce/RunwaySlider";
import { formatINR } from "@/lib/format";
import { Signature } from "@/components/house/Signature";
import { CATEGORIES } from "@/lib/categories";
import { Reveal } from "@/components/motion/Reveal";
import designerPhoto from "@/public/assets/collections/collection-banner/akshtn.jpg";
import { SplitText } from "@/components/motion/SplitText";

/** One vertical rhythm for every home section: equal padding above and below. */
const space = "py-14 md:py-20";

/** The statement the opening sequence lands on (replica/recon.md S06). */
export function HeritageStatement() {
  return (
    <section className="relative isolate overflow-hidden bg-world-bg">
      {/* The Couture's damask wall, at half strength, fading out at the top and foot */}
      <div aria-hidden className="couture-backdrop opacity-50 [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]" />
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

/** Curated this season — four categories, each opening its own page (lib/categories.ts). */
export function CuratedSeason() {
  return (
    <section className={space}>
      <Container>
        <SectionHeading
          title="The Season’s Edit"
          intro="Sculpted gowns, easy suits and undyed wool, in the silhouettes we return to every season."
        />
      </Container>

      {/* Edge to edge: four tall frames, hairline gaps, the name set on the image. */}
      {/* Cards grow from their top-left corner in a stagger; each label then types in. */}
      <Reveal as="ul" threshold={0.15} className="mt-14 grid grid-cols-2 gap-1.5 md:mt-16 lg:grid-cols-4">
        {CATEGORIES.map((c, i) => (
          <li key={c.slug} className="rv-card" style={{ ["--i" as string]: i }}>
            <Link href={`/shop/${c.slug}`} className="group relative block overflow-hidden">
              <Media
                label={c.name}
                src={c.image}
                position="top"
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="aspect-[2/3] transition-transform duration-[1200ms] ease-world group-hover:scale-[1.04]"
              />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-house-black/60 to-transparent" />
              <span className="absolute inset-x-0 bottom-[9%] text-center font-sans text-[clamp(0.95rem,1.7vw,1.6rem)] uppercase tracking-[0.18em] text-house-ivory">
                <SplitText text={c.name} step={45} delay={i * 170 + 650} />
              </span>
            </Link>
          </li>
        ))}
      </Reveal>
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
          <ButtonLink href="/bespoke#begin">Begin your piece</ButtonLink>
        </div>
      </Container>
    </section>
  );
}

export function Designer() {
  return (
    <section className={space}>
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        {/* The atelier stands in until a real portrait of Akshat Nair is supplied. */}
        <Media
          label="The designer in the atelier"
          src={{ src: designerPhoto.src, alt: "A designer in black, seated beside a sculptural white gown on a dress form, studying a fashion sketch, with more sketches spread across the floor" }}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="aspect-[4/5]"
        />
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
