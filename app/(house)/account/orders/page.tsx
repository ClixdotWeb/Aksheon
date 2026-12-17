import { AccountHeader } from "@/components/house/account/AccountHeader";
import { OrderLookup } from "@/components/house/account/OrderLookup";

export const metadata = { title: "Your Orders", robots: { index: false, follow: true } };

// Order tracking (CLAUDE.md §7), by order number and email: no account needed. World: house.
export default function OrdersPage() {
  return (
    <section className="px-5 pb-24 pt-14 md:px-10 md:pb-32 md:pt-20">
      <AccountHeader title="Your Orders" intro="Follow an order from the atelier to your door. Your order number is in your confirmation." />
      <div className="mt-14 md:mt-16">
        <OrderLookup />
      </div>
    </section>
  );
}
