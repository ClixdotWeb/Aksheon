import Link from "next/link";

/** Tabs as links (the tab lives in the address), with an optional count beside each. */
export function Tabs({ tabs, current }: { tabs: { id: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <nav aria-label="Views" className="-mx-1 flex gap-1 overflow-x-auto border-b border-world-text/10 px-1 [scrollbar-width:none]">
      {tabs.map((t) => {
        const on = t.id === current;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            scroll={false}
            className={`relative -mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-[0.9rem] transition-colors ${on ? "border-world-text text-world-text" : "border-transparent text-world-muted hover:text-world-text"}`}
          >
            {t.label}
            {t.count ? <span className="rounded-full bg-house-gold/20 px-1.5 text-[0.7rem] leading-5 text-house-gold-deep">{t.count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
