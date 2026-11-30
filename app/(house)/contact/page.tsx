import { Suspense } from "react";
import { Media } from "@/components/ui/Media";
import { ContactForm, ContactFormFromLink } from "@/components/house/ContactForm";
import atelierWall from "@/public/assets/collections/collection-banner/cnct1.jpg";

export const metadata = { title: "Contact the House" };

// Contact — the concierge and appointments (CLAUDE.md §4). World: house, in the editorial language
// of Styling and Custom Fit. Motion: rises.
// TODO: the concierge's WhatsApp, phone and email, once the client supplies them (§12).
export default function ContactPage() {
  return (
    <>
      <section data-text-static className="overflow-x-clip px-5 pt-12 md:px-10 md:pt-16">
        <div className="mx-auto w-full max-w-[1360px]">
          <div>
            <p className="label-caps text-[0.68rem] text-house-gold-deep motion-safe:animate-rise">Concierge</p>
            <h1 className="mt-5 font-display text-[clamp(2.7rem,7.4vw,7rem)] font-light leading-[0.98] tracking-[-0.01em] text-world-text motion-safe:animate-rise motion-safe:[animation-delay:100ms]">
              Contact <em>the House</em>
            </h1>
            <p className="mt-6 max-w-[34rem] text-[1.02rem] leading-[1.75] text-world-muted motion-safe:animate-rise motion-safe:[animation-delay:220ms] md:mt-8">
              For a piece, a fitting or an occasion. Tell us a little, and the right person in the house will answer.
            </p>
          </div>
        </div>
      </section>

      <section id="appointment" aria-label="Request an appointment" className="scroll-mt-24 px-5 pb-24 pt-12 md:px-10 md:pb-32 md:pt-16">
        <div className="mx-auto grid w-full max-w-[1360px] gap-14 lg:grid-cols-[0.82fr_1fr] lg:gap-[7vw]">
          <div className="relative motion-safe:animate-rise motion-safe:[animation-delay:320ms] lg:sticky lg:top-[7.5rem] lg:self-start">
            <Media
              label=""
              src={{ src: atelierWall.src, alt: "A draped stone-linen gown on a dress form, before an atelier wall pinned with fashion sketches and fabric swatches" }}
              priority
              sizes="(min-width: 1024px) 42vw, 100vw"
              className="aspect-[736/1096] sm:aspect-[4/3] lg:aspect-[736/1096]"
              imgClassName="object-[50%_35%]"
            />
          </div>
          <div className="lg:pt-2">
            <h2 className="heading-caps text-[clamp(1.8rem,2.7vw,2.6rem)] text-world-text">Request an appointment</h2>
            <span aria-hidden className="mt-7 block h-px w-5 bg-world-text" />
            <div className="mt-9">
              <Suspense fallback={<ContactForm />}>
                <ContactFormFromLink />
              </Suspense>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
