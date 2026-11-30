import Link from "next/link";
import { WishlistGrid } from "@/components/commerce/WishlistGrid";

export const metadata = { title: "Your Wishlist" };

// The pieces saved with the heart (on every product card and page), kept in the browser (lib/bag.ts).
export default function Page() {
  return (
    <section aria-labelledby="wishlist-title" className="flex min-h-[70svh] flex-col items-center px-5 pb-28 pt-20 text-center md:pt-28">
      <h1 id="wishlist-title" className="heading-caps text-[clamp(2.2rem,4vw,3.4rem)] text-world-text">
        Wishlist
      </h1>
      <span aria-hidden className="mt-7 flex items-center gap-3 text-world-accent-alt">
        <span className="h-px w-12 bg-current" />
        <span className="size-1.5 rotate-45 bg-current" />
        <span className="h-px w-12 bg-current" />
      </span>

      <WishlistGrid>
      <div className="mt-24 flex flex-col items-center md:mt-28">
        <p className="label-caps text-[0.72rem] text-world-text">No pieces saved yet</p>
        <p className="mt-4 max-w-sm text-[0.95rem] leading-relaxed text-world-muted">Touch the heart on any piece to keep it here, ready for when you return.</p>
        <Link
          href="/shop"
          className="label-caps mt-10 inline-flex min-h-14 items-center justify-center rounded-full border border-world-text px-10 text-world-text transition-colors duration-500 hover:bg-world-text hover:text-world-bg"
        >
          Discover the pieces
        </Link>
      </div>
      </WishlistGrid>
    </section>
  );
}
