import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Personal Stylist" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="A stylist who understands your occasion"
      title="Personal Stylist"
      sections={["Choose your event","City & service location","Browse stylists","Choose your stylist","Availability & quotation","Confirm & pay (full or deposit)"]}
    />
  );
}
