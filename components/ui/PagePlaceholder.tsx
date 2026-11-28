import { Ornament } from "@/components/house/Ornament";

/**
 * Scaffold-only: marks a route that exists but is not built yet, and lists the
 * sections CLAUDE.md requires for it. Replace with the real page.
 */
export function PagePlaceholder({
  eyebrow,
  title,
  intro,
  sections = [],
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  sections?: string[];
}) {
  return (
    <section className="mx-auto max-w-3xl px-6 py-24 text-center">
      <p className="label-caps text-world-accent-alt">{eyebrow}</p>
      <h1 className="font-display mt-6 text-5xl font-light">{title}</h1>
      {intro && <p className="mt-6 text-world-muted">{intro}</p>}
      <Ornament className="mx-auto my-12 w-40" />
      {sections.length > 0 && (
        <ol className="mx-auto max-w-md space-y-3 text-left text-world-muted">
          {sections.map((s, i) => (
            <li key={s} className="flex gap-4 border-b border-world-border pb-3">
              <span className="label-caps text-world-accent">{String(i + 1).padStart(2, "0")}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
