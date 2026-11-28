// Thin rule broken by a small diamond — the logo's divider (CLAUDE.md §2.2).
export function Ornament({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-world-accent ${className}`} aria-hidden>
      <span className="h-px flex-1 bg-current opacity-60" />
      <span className="size-1.5 rotate-45 bg-current" />
      <span className="h-px flex-1 bg-current opacity-60" />
    </div>
  );
}
