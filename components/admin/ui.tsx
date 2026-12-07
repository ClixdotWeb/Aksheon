import Link from "next/link";
import type { Tone } from "@/lib/admin/constants";

// The admin's building blocks, in the house's own language: Cormorant for titles and figures, Jost for
// everything else; white cards on a warm canvas, a hairline and a soft shadow; ink and gold for actions.

const BTN = {
  base: "inline-flex min-h-[2.375rem] shrink-0 items-center justify-center gap-2 rounded-[10px] px-4 text-[0.84rem] font-medium tracking-[0.01em] transition-[background-color,border-color,color,box-shadow] duration-200 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-house-gold-deep",
  primary: "bg-house-ink text-house-ivory shadow-[0_1px_2px_rgba(10,8,7,0.25),inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-house-umber-deep",
  outline: "border border-(--admin-line) bg-house-white text-world-text shadow-[0_1px_2px_rgba(22,18,14,0.05)] hover:border-world-text/25 hover:bg-house-ivory",
  ghost: "text-world-text hover:bg-world-text/[0.05]",
  danger: "border border-house-oxblood/25 bg-house-white text-house-oxblood shadow-[0_1px_2px_rgba(22,18,14,0.05)] hover:border-house-oxblood hover:bg-house-oxblood hover:text-house-ivory",
  small: "min-h-8 rounded-lg px-3 text-[0.78rem]",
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

/** A white card on the canvas: a hairline, a soft shadow. */
export const card = "rounded-[14px] border border-(--admin-line) bg-house-white shadow-[0_1px_2px_rgba(22,18,14,0.04),0_10px_28px_-16px_rgba(22,18,14,0.12)]";
/** A small heading above a group of details (e.g. "Shipping address"). */
export const eyebrow = "text-[0.7rem] font-medium uppercase tracking-[0.1em] text-world-muted";

export function Card({ id, title, action, className = "", bodyClassName = "p-5 md:p-6", children }: { id?: string; title?: React.ReactNode; action?: React.ReactNode; className?: string; bodyClassName?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`${card} scroll-mt-24 ${className}`}>
      {(title || action) && (
        <header className="flex min-h-[3.25rem] items-center justify-between gap-4 border-b border-(--admin-line) px-5 md:px-6">
          {typeof title === "string" ? <h2 className="text-[0.95rem] font-medium text-world-text">{title}</h2> : title}
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Figures side by side in one card, parted by hairlines (the dashboard's top row). */
export function StatGroup({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`grid gap-px overflow-hidden rounded-[14px] border border-(--admin-line) bg-(--admin-line) shadow-[0_1px_2px_rgba(22,18,14,0.04),0_10px_28px_-16px_rgba(22,18,14,0.12)] ${className}`}>{children}</div>;
}

export function StatCard({ label, value, note, href, tone, icon, plain }: { label: string; value: React.ReactNode; note?: React.ReactNode; href?: string; tone?: Tone; icon?: React.ReactNode; /** Inside a StatGroup: no card of its own. */ plain?: boolean }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[0.8rem] font-medium text-world-muted">{label}</p>
        {icon && <span aria-hidden className="-mt-1 hidden size-8 sm:flex shrink-0 items-center justify-center rounded-lg bg-house-gold/12 text-[1rem] text-house-gold-deep">{icon}</span>}
      </div>
      <p className={`mt-3 font-display text-[1.6rem] font-light sm:text-[2.15rem] leading-none tabular-nums ${tone === "bad" ? "text-house-oxblood" : tone === "gold" ? "text-house-gold-deep" : "text-world-text"}`}>{value}</p>
      {note && <p className="mt-2.5 text-[0.8rem] text-world-muted">{note}</p>}
    </>
  );
  const box = plain ? "bg-house-white p-4 sm:p-5" : `${card} p-5`;
  return href ? (
    <Link href={href} className={`${box} group block transition-colors duration-200 ${plain ? "hover:bg-house-ivory" : "hover:border-world-text/20"}`}>
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

const TONES: Record<Tone, string> = {
  neutral: "bg-world-text/[0.05] text-world-muted ring-world-text/10",
  gold: "bg-house-gold/12 text-house-gold-deep ring-house-gold/30",
  good: "bg-house-moss/10 text-house-moss ring-house-moss/20",
  bad: "bg-house-oxblood/[0.07] text-house-oxblood ring-house-oxblood/20",
  ink: "bg-house-ink/[0.07] text-house-ink ring-house-ink/15",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[0.74rem] font-medium leading-none ring-1 ring-inset ${TONES[tone]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current opacity-75" />
      {children}
    </span>
  );
}

/** A status from one of the lists in lib/admin/constants. */
export function StatusBadge({ map, value }: { map: Record<string, { label: string; tone: Tone }>; value: string }) {
  const s = map[value] ?? { label: value, tone: "neutral" as Tone };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function EmptyState({ title, body, action, icon, compact }: { title: string; body?: string; action?: React.ReactNode; icon?: React.ReactNode; compact?: boolean }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? "px-4 py-8" : "px-6 py-16"}`}>
      {icon && <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-house-gold/12 text-[1.3rem] text-house-gold-deep">{icon}</div>}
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
      <h2 className="font-display text-[1.4rem] font-light text-world-text">{children}</h2>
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
