import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Your Wishlist" };

// The pieces saved with the heart (on every product card and the nav). TODO: wishlist service.
export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Account"
      title="Your Wishlist"
      sections={["Pieces you have saved, across every collection","Move a piece to your bag","Share your wishlist with a stylist"]}
    />
  );
}
