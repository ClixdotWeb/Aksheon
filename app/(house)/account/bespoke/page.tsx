import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Your Bespoke Pieces" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Account"
      title="Your Bespoke Pieces"
      sections={["Design approved → Fabric sourced → Embroidery → Stitching → Quality check → Dispatched","Progress photos from the atelier"]}
    />
  );
}
