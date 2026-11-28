import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Choose Your Stylist" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="The Style"
      title="Choose Your Stylist"
      sections={["Filters — city, event, specialisation, price, date, rating","Stylist cards","Book this Stylist"]}
    />
  );
}
