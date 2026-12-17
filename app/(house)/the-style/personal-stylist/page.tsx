import { EventBookingPage } from "@/components/booking/EventBookingPage";

export const metadata = {
  title: "Personal Stylist",
  description: "A stylist of the house for your wedding, engagement, cocktail, party, photoshoot or wardrobe: at your home, venue, hotel or studio, in your city.",
};

// The Style: a stylist for an event, in person (CLAUDE.md §6.2). World: house. Motion: rises.
export default function PersonalStylistPage({ searchParams }: PageProps<"/the-style/personal-stylist">) {
  return (
    <EventBookingPage
      primary="STYLIST"
      eyebrow="A stylist who understands your occasion"
      title="Personal Stylist"
      intro="Tell us the occasion, the date and the city. Choose your stylist, or let the house choose, and receive a quotation within a working day."
      searchParams={searchParams}
    />
  );
}
