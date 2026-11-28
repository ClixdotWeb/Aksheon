import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Your Appointments" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Account"
      title="Your Appointments"
      sections={["Upcoming & past consultations","Stylist & makeup bookings","Reschedule or cancel per policy","Join call","Book a follow-up"]}
    />
  );
}
