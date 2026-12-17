import { getAllProfessionals } from "@/lib/cms";
import { ProfessionalFeature } from "@/components/booking/ProfessionalProfile";
import { EVENT_TYPES } from "@/lib/booking";
import { Container, SectionHeading, TextLink } from "@/components/ui/Section";
import { Reveal } from "@/components/motion/Reveal";
import { EditorialBand, EditorialIntro, EditorialRow } from "@/components/house/Editorial";
import { SalonBand, SalonSteps } from "@/components/house/Salon";
import outfit from "@/public/assets/collections/collection-banner/ftr11.jpg";
import drawing from "@/public/assets/collections/collection-banner/sld2.jpg";
import fitting from "@/public/assets/collections/collection-banner/sld4.jpg";
import artistAtWork from "@/public/assets/collections/collection-banner/mkup2.jpg";

export const metadata = { title: "Styling & Makeup" };

// AKSHEON: The Style — styling and makeup on one page (CLAUDE.md §6). World: house. An editorial
// layout in two chapters, the second mirroring the first. Motion: rises (components/house/Editorial.tsx).
export default async function StylingPage() {
  const stylists = await getAllProfessionals();
  const occasions = EVENT_TYPES.map((e) => e.label.toLowerCase());

  return (
    <>
      {/* ── STYLING ── */}
      <EditorialBand cloth="earth-wool-coat" clothClass="object-[50%_78%] max-md:origin-[50%_96%] max-md:scale-[2.2]" portrait="fit-pantsuit" portraitClass="object-[50%_30%]" title="The House of Style" />
      <EditorialIntro
        title="Dressed for Who You Are"
        paragraphs={[
          "Your personal fashion destination: a stylist on a call or at your event, and a makeup artist to finish the look.",
          "Every appointment begins with who you are and where you are going. The pieces follow.",
        ]}
        photo={{ src: fitting.src, alt: "A figure in a long tan coat stands in profile in a bright fitting room, jackets on dress forms behind" }}
        photoClass="object-[50%_22%]"
        around="Akshéon · The Style"
        primary={{ href: "/the-style/consultation", label: "Begin your consultation" }}
        secondary={{ href: "#makeup", label: "Discover makeup" }}
      />
      <EditorialRow
        label="The services"
        items={[
          {
            label: "Online",
            title: "Stylist consultation",
            body: "By video or phone. Share your occasion and receive a curated edit you can shop.",
            photo: { src: drawing.src, alt: "A hand choosing among fabric swatches laid over fashion sketches on an atelier table" },
            photoClass: "object-[50%_40%]",
            href: "/the-style/consultation",
            cta: "Begin your consultation",
          },
          {
            label: "In person",
            title: "A stylist for your event",
            body: "At your home, venue, hotel or studio, priced by city and occasion.",
            photo: { src: outfit.src, alt: "A burgundy leather jacket and wide white trousers with a large woven black clutch" },
            href: "/the-style/personal-stylist",
            cta: "Reserve your stylist",
          },
          {
            label: "Makeup",
            title: "Makeup artist",
            body: "Bridal, HD and airbrush, editorial and evening artists, booked with your look.",
            photo: { src: artistAtWork.src, alt: "A makeup artist with long dark hair sweeping highlighter across a model's cheek, against a white studio wall" },
            photoClass: "object-[50%_45%]",
            href: "/the-style/makeup-artist",
            cta: "Reserve your artist",
          },
        ]}
      />

      <section className="border-t border-world-border py-24 md:py-32">
        <Container>
          <SectionHeading eyebrow="Styling" title="How a Booking Unfolds" intro={`For ${occasions.slice(0, -1).join(", ")} and ${occasions.at(-1)}.`} />
          <SalonSteps
            steps={[
              { title: "Your occasion", body: "Tell us the event, the date and the city.", href: "/the-style/personal-stylist" },
              { title: "Choose a stylist", body: "Browse portfolios, specialities and calendars.", href: "#stylists" },
              { title: "Date & quote", body: "Hold a date and receive the stylist's quote.", href: "/the-style/personal-stylist" },
              { title: "Confirm", body: "Confirm the booking with an advance or in full.", href: "/account/appointments" },
              { title: "Your edit", body: "Your looks, curated and ready to wear.", href: "/the-style/consultation" },
            ]}
            action={{ href: "/the-style/personal-stylist", label: "Reserve your stylist" }}
            secondary={{ href: "/account/appointments", label: "Find a booking" }}
          />
          {/* The house's stylists, or a line until the first is published */}
          {stylists.length > 0 && (
            <div id="stylists" className="mt-24 scroll-mt-28">
              <SectionHeading eyebrow="The house's stylists" title={stylists.length === 1 ? "Meet Your Stylist" : "Meet Your Stylists"} />
              <div className="mt-14 flex flex-col gap-24 md:mt-16">
                {stylists.map((p, i) => (
                  <ProfessionalFeature key={p.id} person={p} mirrored={i % 2 === 1} />
                ))}
              </div>
            </div>
          )}
          {stylists.length === 0 && (
            <Reveal className="mx-auto mt-24 flex max-w-2xl flex-col items-center gap-6 text-center">
              <p className="rv-rise font-display text-[1.7rem] font-light italic leading-snug text-world-text">
                The house&rsquo;s stylists will be introduced here, with their portfolios, cities and calendars.
              </p>
              <div className="rv-rise [--rv-delay:150ms]">
                <TextLink href="/the-style/consultation">Begin with a consultation</TextLink>
              </div>
            </Reveal>
          )}
        </Container>
      </section>

      {/* ── MAKEUP: the second chapter, linked to as #makeup ── */}
      <EditorialBand id="makeup" as="h2" mirrored cloth="art-white-pleats" clothClass="object-[50%_92%] max-md:origin-[45%_66%] max-md:scale-[2.4]" portrait="glow-portrait" title="Makeup, booked with your look" />
      <EditorialIntro
        mirrored
        title="For Your Most Photographed Day"
        paragraphs={[
          "Makeup artists chosen by the house, in your city: for the day itself, a trial before it, or every evening of a wedding.",
          "Every artist works from the piece you will wear, so skin, colour and jewellery are finished as one look.",
        ]}
        photo="makeup-blush"
        around="Akshéon · Makeup"
        primary={{ href: "/the-style/makeup-artist", label: "Reserve your artist" }}
      />
      <EditorialRow
        label="The specialities"
        items={[
          { label: "Bridal", title: "Bridal", body: "Long-wear makeup for the ceremony, made for heat, tears and every photograph.", photo: "art-white-pleats", photoClass: "object-[50%_55%]" },
          { label: "Skin", title: "HD & airbrush", body: "A light, even finish that holds close to the camera.", photo: "earth-ivory-slip", photoClass: "object-[50%_38%]" },
          { label: "Editorial", title: "Editorial", body: "Colour and shape for shoots, campaigns and the runway.", photo: "makeup-eye", photoClass: "object-center" },
          { label: "Evening", title: "Evening & party", body: "Cocktail and reception looks, from soft to statement.", photo: "art-red-pleats", photoClass: "object-[50%_45%]" },
        ]}
      />

      <section className="border-t border-world-border py-24 md:py-32">
        <Container>
          <SectionHeading eyebrow="Makeup" title="From Trial to the Day" />
          <SalonSteps
            steps={[
              { title: "Your look", body: "Share the pieces you will wear and the occasion.", href: "/the-style/makeup-artist" },
              { title: "Choose an artist", body: "Browse portfolios, packages and cities served.", href: "/the-style/makeup-artist" },
              { title: "A trial", body: "Meet your artist before the day, to settle the look.", href: "/the-style/makeup-artist" },
              { title: "The day", body: "Your artist arrives at your home, venue or hotel.", href: "/the-style/makeup-artist" },
            ]}
            action={{ href: "/the-style/makeup-artist", label: "Reserve your artist" }}
            secondary={{ href: "/account/appointments", label: "Find a booking" }}
          />
        </Container>
      </section>

      <SalonBand
        eyebrow="For weddings & photoshoots"
        title="Stylist and Makeup, Together"
        body="One appointment for the whole look: your stylist and your makeup artist, working from the same pieces."
        primary={{ href: "/the-style/personal-stylist?both=1", label: "Request an appointment" }}
        secondary={{ href: "/the-style/consultation", label: "Begin with a consultation" }}
      />
    </>
  );
}
