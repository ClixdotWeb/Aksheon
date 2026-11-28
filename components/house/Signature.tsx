// "AKSHAT NAIR" rendered by the site, never baked into images (CLAUDE.md §5.4, §11.7).
export function Signature({ vertical = false }: { vertical?: boolean }) {
  return (
    <span
      className={`font-display tracking-[0.3em] text-world-accent uppercase ${vertical ? "[writing-mode:vertical-rl]" : ""}`}
    >
      Akshat Nair
    </span>
  );
}
