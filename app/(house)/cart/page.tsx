import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Your Bag" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Akshéon"
      title="Your Bag"
      sections={["Pieces","Delivery estimate","Proceed to checkout"]}
    />
  );
}
