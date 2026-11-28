import Link from "next/link";
import { themeToCssVars, worlds, type ElementId } from "@/themes";
import { ArrowIcon } from "@/components/ui/Icons";
import { Media } from "@/components/ui/Media";
import { WORLD_PHOTO } from "@/lib/media";

/**
 * A door into one world. The card carries that world's own tokens, so its colour,
 * accent and motion timing (duration/ease) are the world's — not the house's.
 */
export function WorldCard({
  id,
  index,
  size = "menu",
  onNavigate,
}: {
  id: ElementId;
  index: number;
  size?: "menu" | "door";
  onNavigate?: () => void;
}) {
  const w = worlds[id];
  const door = size === "door";
  return (
    <Link
      href={`/elements/${id}`}
      onClick={onNavigate}
      style={themeToCssVars(w)}
      className="group relative flex h-full flex-col overflow-hidden border border-world-border bg-world-bg text-world-text"
    >
      {door && (
        <div className="relative overflow-hidden">
          <Media
            label={w.shortName}
            src={WORLD_PHOTO[id]}
            position="top"
            sizes="(min-width: 1024px) 20vw, (min-width: 640px) 50vw, 100vw"
            className="aspect-[3/4] transition-transform duration-(--world-duration) ease-world group-hover:scale-[1.04]"
          />
          <span aria-hidden className="absolute inset-0 bg-world-bg/10 mix-blend-multiply" />
        </div>
      )}
      <div className={`relative flex flex-1 flex-col justify-between gap-6 ${door ? "p-6" : "min-h-[17rem] p-6"}`}>
        <span
          aria-hidden
          className="absolute inset-0 bg-world-surface opacity-0 transition-opacity duration-(--world-duration) ease-world group-hover:opacity-100 group-focus-visible:opacity-100"
        />
        <span className="relative flex items-center justify-between">
          <span className="label-caps text-world-accent">{["I", "II", "III", "IV", "V"][index]}</span>
          <ArrowIcon className="-translate-x-2 text-base text-world-accent opacity-0 transition duration-(--world-duration) ease-world group-hover:translate-x-0 group-hover:opacity-100" />
        </span>
        <span className="relative">
          <span className="block font-display text-[2rem] font-light leading-none transition-transform duration-(--world-duration) ease-world group-hover:-translate-y-1">
            {w.shortName}
          </span>
          <span
            aria-hidden
            className="mt-4 block h-px w-full origin-left scale-x-[0.18] bg-world-accent transition-transform duration-(--world-duration) ease-world group-hover:scale-x-100"
          />
          <span className="mt-4 block text-[0.8125rem] leading-relaxed text-world-muted">{w.mood.join(" · ")}</span>
        </span>
      </div>
    </Link>
  );
}
