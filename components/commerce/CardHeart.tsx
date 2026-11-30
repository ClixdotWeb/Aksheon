"use client";

import { HeartIcon } from "@/components/ui/Icons";
import { WishButton } from "./BagParts";

/** The card's heart, in its dark circle. */
export function CardHeart({ slug, name }: { slug: string; name: string }) {
  return (
    <WishButton slug={slug} name={name} className="absolute right-3 top-3 flex size-11 items-center justify-center">
      {(saved) => (
        <span className="flex size-10 items-center justify-center rounded-full bg-house-black/65 text-[1.05rem] text-house-ivory transition-colors duration-300 group-hover:bg-house-black/80">
          <HeartIcon className={saved ? "fill-current" : ""} />
        </span>
      )}
    </WishButton>
  );
}
