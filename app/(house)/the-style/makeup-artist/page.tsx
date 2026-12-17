import { EventBookingPage } from "@/components/booking/EventBookingPage";

export const metadata = {
  title: "Makeup Artist",
  description: "A makeup artist of the house for your wedding, engagement, party or photoshoot: bridal, HD and airbrush, editorial and evening looks, in your city.",
};

// The Style: a makeup artist for an event (CLAUDE.md §6.4), the same booking as a stylist's. World: house.
export default function MakeupArtistPage({ searchParams }: PageProps<"/the-style/makeup-artist">) {
  return (
    <EventBookingPage
      primary="MAKEUP"
      eyebrow="Makeup, booked with your look"
      title="Makeup Artist"
      intro="Bridal, HD and airbrush, editorial and evening artists. Tell us the occasion, the date and the city, and receive a quotation within a working day."
      searchParams={searchParams}
    />
  );
}
