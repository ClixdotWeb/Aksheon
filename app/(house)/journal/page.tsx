import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Journal" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Editorial & campaign stories"
      title="Journal"
      sections={["Featured story","Campaigns","Craft & atelier notes"]}
    />
  );
}
