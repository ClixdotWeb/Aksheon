import Link from "next/link";
import type { Tone } from "@/lib/admin/constants";

// The admin's building blocks, in the house's own language: Cormorant for titles, Jost in small
// capitals for labels, ink pills for actions, hairlines on ivory, soft rounded cards.

const BTN = {
  base: "label-caps inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-[0.64rem] transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-world-accent",
  primary: "bg-world-text text-world-bg hover:bg-world-accent",
  outline: "border border-world-text/30 text-world-text hover:border-world-text",
  ghost: "text-world-text hover:bg-world-text/6",
  danger: "border border-house-oxblood/45 text-house-oxblood hover:bg-house-oxblood hover:text-house-ivory",
  small: "min-h-8 px-3.5 text-[0.6rem]",
};
export type ButtonVariant = "primary" | "outline" | "ghost" | "danger";
export const buttonClass = (variant: ButtonVariant = "primary", small = false, extra = "") => `${BTN.base} ${BTN[variant]} ${small ? BTN.small : ""} ${extra}`;

export function ButtonLink({ href, variant = "outline", small, external, className = "", children }: { href: string; variant?: ButtonVariant; small?: boolean; external?: boolean; className?: string; children: React.ReactNode }) {
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={buttonClass(variant, small, className)}>
      {children}
    </a>
  ) : (
    <Link href={href} className={buttonClass(variant, small, className)}>
      {children}
    </Link>
  );
}

export const card = "rounded-2xl border border-world-text/10 bg-house-white/55 shadow-[0_10px_30px_-24px_color-mix(in_srgb,var(--house-black)_45%,transparent)]";

export function Card({ title, action, className = "", bodyClassName = "p-5 md:p-6", children }: { title?: React.ReactNode; action?: React.ReactNode; className?: string; bodyClassName?: string; children: React.ReactNode }) {
  return (
    <section className={`${card} ${className}`}>
      {(title || action) && (
        <header className="flex min-h-14 items-center justify-between gap-4 border-b border-world-text/8 px-5 md:px-6">
          {typeof title === "string" ? <h2 className="label-caps text-[0.64rem] text-world-text">{title}</h2> : title}
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function StatCard({ label, value, note, href, tone }: { label: string; value: React.ReactNode; note?: React.ReactNode; href?: string; tone?: Tone }) {
  const body = (
    <>
      <p className="label-caps text-[0.6rem] text-world-muted">{label}</p>
      <p className={`mt-3 font-display text-[2.1rem] font-light leading-none tabular-nums ${tone === "bad" ? "text-house-oxblood" : tone === "gold" ? "text-world-accent" : "text-world-text"}`}>{value}</p>
      {note && <p className="mt-2.5 text-[0.82rem] text-world-muted">{note}</p>}
    </>
  );
  return href ? (
    <Link href={href} className={`${card} group block p-5 transition-[border-color,transform] duration-500 hover:-translate-y-0.5 hover:border-world-text/25`}>
      {body}
    </Link>
  ) : (
    <div className={`${card} p-5`}>{body}</div>
  );
}

const TONES: Record<Tone, string> = {
  neutral: "bg-world-text/6 text-world-muted",
  gold: "bg-house-gold/18 text-house-gold-deep",
  good: "bg-house-moss/12 text-house-moss",
  bad: "bg-house-oxblood/10 text-house-oxblood",
  ink: "bg-world-text text-world-bg",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex min-h-6 items-center whitespace-nowrap rounded-full px-2.5 text-[0.72rem] font-medium leading-none ${TONES[tone]}`}>{children}</span>;
}

/** A status from one of the lists in lib/admin/constants. */
export function StatusBadge({ map, value }: { map: Record<string, { label: string; tone: Tone }>; value: string }) {
  const s = map[value] ?? { label: value, tone: "neutral" as Tone };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function EmptyState({ title, body, action, icon, compact }: { title: string; body?: string; action?: React.ReactNode; icon?: React.ReactNode; compact?: boolean }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "px-4 py-8" : "px-6 py-16"}`}>
      {icon && <div className="mb-4 flex size-12 items-center justify-center rounded-full border border-world-text/12 text-[1.3rem] text-world-accent">{icon}</div>}
      <p className={`font-display font-light text-world-text ${compact ? "text-[1.2rem]" : "text-[1.5rem]"}`}>{title}</p>
      {body && <p className="mt-2 max-w-sm text-[0.9rem] leading-relaxed text-world-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "This could not be loaded", body = "Please try again in a moment.", action }: { title?: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <p className="font-display text-[1.5rem] font-light text-house-oxblood">{title}</p>
      <p className="mt-2 max-w-sm text-[0.9rem] text-world-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`admin-skeleton rounded-lg ${className}`} />;
}

/** A label and its value, in a definition list. */
export function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-3 py-2 text-[0.92rem]">
      <dt className="text-world-muted">{label}</dt>
      <dd className="min-w-0 break-words text-world-text">{children ?? "—"}</dd>
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="font-display text-[1.45rem] font-light text-world-text">{children}</h2>
      {action}
    </div>
  );
}

/** A product's photograph, or a quiet placeholder. */
export function Thumb({ src, alt = "", size = "size-11" }: { src?: string | null; alt?: string; size?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- admin thumbnails: small, many, any source
    <img src={src} alt={alt} loading="lazy" className={`${size} shrink-0 rounded-lg bg-world-text/6 object-cover object-top`} />
  ) : (
    <span aria-hidden className={`${size} shrink-0 rounded-lg bg-world-text/6`} />
  );
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="whitespace-nowrap text-world-accent" aria-label={`${rating} out of 5`}>
      {"★".repeat(rating)}
      <span className="text-world-text/15">{"★".repeat(5 - rating)}</span>
    </span>
  );
}
