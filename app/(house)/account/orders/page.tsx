import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Your Orders" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Account"
      title="Your Orders"
      sections={["Placed → Confirmed → In Atelier → Quality Check → Shipped → Out for Delivery → Delivered","Courier tracking","Invoice download","Returns & exchange request"]}
    />
  );
}
