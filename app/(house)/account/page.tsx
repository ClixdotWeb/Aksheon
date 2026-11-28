import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Your Account" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Profile, measurements, wishlist"
      title="Your Account"
      sections={["Profile & addresses","Measurement profiles","Wishlist","Saved stylist edits"]}
    />
  );
}
