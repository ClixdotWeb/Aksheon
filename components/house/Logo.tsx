import Link from "next/link";

/**
 * The Akshéon logo (the client's artwork, public/assets/collections/collection-banner/
 * Aksheon_Logo (2).png), cut from its black ground into two transparent shapes:
 *   logo-wordmark.png  the wordmark with its swoosh and spark (the nav, the menu);
 *   logo-lockup.png    the wordmark, the rule with its ornament and the endorsement (the footer).
 *
 * Drawn as a mask filled with gold, so it suits every surface: the house gold is mixed with the
 * page's own text colour — deep gold on ivory, light gold on dark grounds and over photographs —
 * with a soft sheen across it, like the metal in the artwork. Replace with logo-wordmark.svg once
 * the client supplies vectors (CLAUDE.md §2.2).
 */
const GOLD =
  "linear-gradient(100deg, color-mix(in srgb, var(--house-gold) 58%, var(--world-text)) 0%, color-mix(in srgb, var(--house-gold) 72%, var(--world-text)) 46%, color-mix(in srgb, var(--house-gold) 58%, var(--world-text)) 100%)";

function Mark({ src, ratio, className }: { src: string; ratio: string; className: string }) {
  return (
    <span
      aria-hidden
      className={`block ${className}`}
      style={{
        aspectRatio: ratio,
        background: GOLD,
        maskImage: `url(${src})`,
        WebkitMaskImage: `url(${src})`,
        maskSize: "100% 100%",
        WebkitMaskSize: "100% 100%",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
      }}
    />
  );
}

export function Logo({
  withEndorsement = true,
  size = "nav",
  onNavigate,
}: {
  withEndorsement?: boolean;
  size?: "nav" | "large";
  onNavigate?: () => void;
}) {
  const large = size === "large";
  return (
    <Link href="/" onClick={onNavigate} className="inline-flex flex-col items-center leading-none" aria-label="Akshéon, The House of Akshat Nair, home">
      {large ? (
        <Mark src="/assets/logo/logo-lockup.png" ratio="1002 / 346" className="w-[clamp(16rem,58vw,46rem)]" />
      ) : (
        <>
          <Mark src="/assets/logo/logo-wordmark.png" ratio="1002 / 218" className="w-[8.25rem] md:w-[10rem]" />
          {withEndorsement && (
            <span
              aria-hidden
              className="label-caps mt-1.5 hidden text-[0.5rem] tracking-[0.42em] md:block"
              style={{ color: "color-mix(in srgb, var(--house-gold) 58%, var(--world-text))" }}
            >
              The House of Akshat Nair
            </span>
          )}
        </>
      )}
    </Link>
  );
}
