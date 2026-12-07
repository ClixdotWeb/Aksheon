import "server-only";
import { updateTag } from "next/cache";

// The storefront caches what it reads from the house database under these tags. An admin change
// (always a server action) expires them at once, so the next visit to the shop shows it.
export const STOREFRONT_TAGS = { products: "products", content: "content", reviews: "reviews", banners: "banners" } as const;

export function refreshStorefront(tag: keyof typeof STOREFRONT_TAGS = "products") {
  updateTag(STOREFRONT_TAGS[tag]);
}
