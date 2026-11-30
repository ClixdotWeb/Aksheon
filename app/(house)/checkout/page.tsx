import { Suspense } from "react";
import { Checkout } from "@/components/commerce/Checkout";

export const metadata = { title: "Checkout" };

// Checkout on one page, confirmation included (components/commerce/Checkout.tsx). World: house.
export default function CheckoutPage() {
  return (
    <div data-text-static className="min-h-[70svh]">
      <Suspense fallback={null}>
        <Checkout />
      </Suspense>
    </div>
  );
}
