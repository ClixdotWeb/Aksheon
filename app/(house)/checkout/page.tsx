import { PagePlaceholder } from "@/components/ui/PagePlaceholder";

export const metadata = { title: "Checkout" };

export default function Page() {
  return (
    <PagePlaceholder
      eyebrow="Akshéon"
      title="Checkout"
      sections={["Contact (guest allowed)","Delivery","Payment — Razorpay (INR) / Stripe (international)","Confirmation, invite to create an account"]}
    />
  );
}
