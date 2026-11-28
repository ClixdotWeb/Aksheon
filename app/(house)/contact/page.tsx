import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Contact the House" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Concierge"
      title="Contact the House"
      sections={["Concierge & WhatsApp","Request an appointment"]}
    />
  );
}
