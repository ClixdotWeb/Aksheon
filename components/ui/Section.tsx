import Link from "next/link";
import { ArrowIcon } from "./Icons";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";

/** Page-width container. */
export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1440px] px-5 md:px-10 ${className}`}>{children}</div>;
}

/**
 * The house's section voice (from the "Heritage, worn beautifully" statement):
 * Cormorant caps in deep gold, a plain Jost line beneath. Letters rise in on entering view,
 * the line follows word by word (replica/recon.md S08–S09).
 */
export function SectionHeading({
  title,
  intro,
  eyebrow,
  align = "center",
  action,
}: {
  title: string;
  intro?: string;
  eyebrow?: string;
  align?: "center" | "left";
  action?: { href: string; label: string };
}) {
  const heading = (
    <>
      {eyebrow && <p className="label-caps mb-4 text-world-accent">{eyebrow}</p>}
      <h2 className="heading-caps text-[clamp(2rem,4vw,3.25rem)] text-world-text">
        <SplitText text={title} />
      </h2>
      {intro && (
        <p className={`mt-4 text-[0.975rem] leading-relaxed text-world-muted ${align === "center" ? "mx-auto max-w-xl" : "max-w-xl"}`}>
          <SplitText text={intro} by="words" delay={title.length * 28 + 120} />
        </p>
      )}
    </>
  );

  if (align === "left") {
    return (
      <Reveal className="flex flex-wrap items-end justify-between gap-6">
        <div>{heading}</div>
        {action && <TextLink href={action.href}>{action.label}</TextLink>}
      </Reveal>
    );
  }
  return <Reveal className="mx-auto max-w-2xl text-center">{heading}</Reveal>;
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="nav-link group">
      {children}
      <ArrowIcon className="text-sm transition-transform duration-(--world-duration) ease-world group-hover:translate-x-1" />
    </Link>
  );
}

/**
 * Invitation button — always the pill shape of the statement button.
 * solid: filled; outline: thin border in the text colour; pill: thin border in deep gold.
 */
export function ButtonLink({
  href,
  children,
  variant = "solid",
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  variant?: "solid" | "outline" | "pill";
  className?: string;
}) {
  const styles =
    variant === "solid"
      ? "border border-world-text bg-world-text text-world-bg hover:border-world-accent hover:bg-world-accent"
      : variant === "pill"
        ? "border border-world-accent text-world-accent hover:bg-world-accent hover:text-world-bg"
        : "border border-world-text text-world-text hover:bg-world-text hover:text-world-bg";
  return (
    <Link
      href={href}
      className={`label-caps inline-flex min-h-14 items-center justify-center rounded-full px-10 transition-colors duration-(--world-duration) ease-world ${styles} ${className}`}
    >
      {children}
    </Link>
  );
}
