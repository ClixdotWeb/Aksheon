import Link from "next/link";
import { ELEMENT_IDS, type ElementId } from "@/themes/types";
import { worlds } from "@/themes";

/**
 * The end of every collection page: one button straight to the next collection, so moving
 * from one to the next never means scrolling back to the top. The Future leads back to The
 * Couture. In the page's own colours (the world's tokens).
 */
export function NextCollection({ current }: { current: ElementId }) {
  const next = ELEMENT_IDS[(ELEMENT_IDS.indexOf(current) + 1) % ELEMENT_IDS.length];
  return (
    <div className="flex justify-center px-5 pb-20 pt-6 md:pb-24">
      <Link
        href={`/elements/${next}`}
        className="label-caps inline-flex min-h-14 items-center justify-center whitespace-nowrap rounded-full border border-world-text px-10 text-world-text max-sm:px-6 max-sm:text-[0.6rem] max-sm:[letter-spacing:0.2em] transition-colors duration-500 hover:bg-world-text hover:text-world-bg"
      >
        Next collection: {worlds[next].shortName}
      </Link>
    </div>
  );
}
