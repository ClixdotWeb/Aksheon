import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Online Consultation" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Your personal style consultation, wherever you are"
      title="Online Consultation"
      sections={["Choose a slot (IST default, time-zone aware)","Video or phone call","Your brief — occasion, date, budget, preferences, sizes","Payment & confirmation with calendar invite","Session","Your curated edit from the stylist","Book a follow-up"]}
    />
  );
}
