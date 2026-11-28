import Image from "next/image";
import { photo, type PhotoKey } from "@/lib/media";

/**
 * A photograph filling its box (object-cover), or a labelled placeholder when no photo is set.
 * The box size comes from the caller (aspect-*, h-*, or absolute inset-0).
 */
export function Media({
  label,
  src,
  className = "",
  sizes = "(min-width: 1024px) 33vw, 50vw",
  priority = false,
  position = "center",
  imgClassName = "",
}: {
  label: string;
  src?: PhotoKey | { src: string; alt: string };
  className?: string;
  sizes?: string;
  priority?: boolean;
  position?: "center" | "top";
  imgClassName?: string;
}) {
  // Callers may position the box absolutely; only default to `relative` when they do not.
  const position_ = /\b(absolute|fixed|sticky)\b/.test(className) ? "" : "relative";
  if (src) {
    const p = typeof src === "string" ? photo(src) : src;
    return (
      <div className={`${position_} overflow-hidden bg-world-surface ${className}`}>
        <Image
          src={p.src}
          alt={p.alt}
          fill
          sizes={sizes}
          priority={priority}
          className={`object-cover ${position === "top" ? "object-[50%_20%]" : ""} ${imgClassName}`}
        />
      </div>
    );
  }
  return (
    <div role="img" aria-label={label} className={`${position_} overflow-hidden bg-world-surface ${className}`}>
      <span className="absolute bottom-3 left-3 right-3 text-[0.6875rem] tracking-wide text-world-muted">{label}</span>
    </div>
  );
}
