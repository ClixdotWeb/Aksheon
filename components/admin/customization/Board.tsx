"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { moveItem } from "@/app/admin/(panel)/custom/studio-actions";
import { Dropdown } from "../Dropdown";
import { toast } from "../toast";

export type BoardCard = {
  id: string;
  orderNo: string;
  customer: string;
  name: string;
  image: string | null;
  stage: string;
  tailor: string | null;
  tailorId: string | null;
  due: string | null; // YYYY-MM-DD
  kind: string; // "Made to measure" | "Customised"
  approved: boolean;
  paid: boolean;
  alterations: number;
};

type Stage = { id: string; label: string };

const DAY = 86_400_000;
/** On time, due within two days, or late; from the due date and today (India). */
function deadline(due: string | null, today: string) {
  if (!due) return { tone: "none" as const, text: "No due date" };
  const days = Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
  if (days < 0) return { tone: "late" as const, text: `${-days} ${days === -1 ? "day" : "days"} late` };
  if (days <= 2) return { tone: "soon" as const, text: days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : "Due in 2 days" };
  return { tone: "ok" as const, text: `Due ${new Date(`${due}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` };
}
const EDGE = { late: "before:bg-house-oxblood", soon: "before:bg-house-gold", ok: "before:bg-house-moss", none: "before:bg-transparent" };

/**
 * The atelier's board: a column a stage, a card a piece. Drag a card to move it (or use its menu);
 * open one for everything about it. Shipped asks for a passed quality check first.
 */
export function Board({ cards: initial, stages, tailors, today, nav }: { cards: BoardCard[]; stages: Stage[]; tailors: { id: string; name: string }[]; today: string; /** The page's view switch, shown on the board's own row */ nav?: React.ReactNode }) {
  const [stage, setStage] = useState<string | null>(null);
  const [cards, setCards] = useState(initial);
  const [was, setWas] = useState(initial);
  if (was !== initial) {
    setWas(initial);
    setCards(initial);
  }
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [who, setWho] = useState("");
  const [lateOnly, setLateOnly] = useState(false);
  const [, start] = useTransition();
  const path = usePathname();
  const sp = useSearchParams();
  const open = (id: string) => {
    const q = new URLSearchParams(sp.toString());
    q.set("item", id);
    return `${path}?${q}`;
  };

  const move = (id: string, stage: string) => {
    const card = cards.find((c) => c.id === id);
    if (!card || card.stage === stage) return;
    const before = card.stage;
    setCards((all) => all.map((c) => (c.id === id ? { ...c, stage } : c)));
    start(async () => {
      const fd = new FormData();
      fd.append("itemId", id);
      fd.append("stage", stage);
      const r = await moveItem(fd);
      toast(r.message, r.ok);
      if (!r.ok) setCards((all) => all.map((c) => (c.id === id ? { ...c, stage: before } : c)));
    });
  };

  const shown = cards.filter((c) => (!who || (who === "none" ? !c.tailorId : c.tailorId === who)) && (!lateOnly || deadline(c.due, today).tone === "late"));
  const late = cards.filter((c) => c.stage !== "SHIPPED" && deadline(c.due, today).tone === "late").length;

  const DUE = { late: "text-house-oxblood", soon: "text-house-gold-deep", ok: "text-world-muted", none: "text-world-muted/60" };
  const lateIn = (id: string) => shown.filter((c) => c.stage === id && id !== "SHIPPED" && deadline(c.due, today).tone === "late").length;
  const current = stage ?? stages.find((x) => shown.some((c) => c.stage === x.id))?.id ?? stages[0].id;
  const at = stages.findIndex((x) => x.id === current);
  const next = stages[at + 1];
  // Soonest due first; pieces without a date after them
  const list = shown.filter((c) => c.stage === current).sort((x, y) => (x.due ?? "9999").localeCompare(y.due ?? "9999"));

  return (
    <div className="flex flex-col gap-5">
      {/* One row: the views (from the page), the filters */}
      <div className="flex flex-wrap items-center gap-2">
        {nav}
        <span className="ml-auto flex items-center gap-2">
          <Dropdown label="Tailor" value={who} onChange={setWho} className="w-44" options={[{ value: "", label: "Every tailor" }, { value: "none", label: "Not assigned" }, ...tailors.map((t) => ({ value: t.id, label: t.name }))]} />
          {late > 0 && (
            <button type="button" aria-pressed={lateOnly} onClick={() => setLateOnly(!lateOnly)} className={`flex min-h-[2.375rem] items-center gap-2 rounded-[10px] border px-3 text-[0.84rem] font-medium transition-colors ${lateOnly ? "border-house-oxblood bg-house-oxblood text-house-ivory" : "border-house-oxblood/30 bg-house-white text-house-oxblood"}`}>
              <span className="size-1.5 rounded-full bg-current" />
              {late} late
            </button>
          )}
        </span>
      </div>

      {/* The pipeline: every stage, its count; choose one, or drop a card on it */}
      <ol aria-label="Stages" className="flex overflow-x-auto rounded-[14px] border border-(--admin-line) bg-house-white p-1.5 shadow-[0_1px_2px_rgba(22,18,14,0.04)] [scrollbar-width:none]">
        {stages.map((x, i) => {
          const n = shown.filter((c) => c.stage === x.id).length;
          const on = x.id === current;
          const lt = lateIn(x.id);
          return (
            <li key={x.id} className="flex min-w-[9.5rem] flex-1 items-center">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => setStage(x.id)}
                onDragOver={(e) => {
                  if (!drag) return;
                  e.preventDefault();
                  setOver(x.id);
                }}
                onDragLeave={() => setOver(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag) move(drag, x.id);
                  setDrag(null);
                  setOver(null);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-3.5 py-2.5 text-left transition-colors ${on ? "bg-house-ink text-house-ivory" : over === x.id ? "bg-house-gold/15 ring-2 ring-house-gold-deep/50" : "hover:bg-world-text/[0.04]"}`}
              >
                <span className="min-w-0">
                  <span className={`block text-[0.68rem] font-medium uppercase tracking-[0.08em] ${on ? "text-house-ivory/60" : "text-world-muted"}`}>Step {i + 1}</span>
                  <span className="block truncate text-[0.88rem] font-medium">{x.label}</span>
                </span>
                <span className="flex flex-col items-end">
                  <span className={`font-display text-[1.5rem] font-light leading-none tabular-nums ${n ? "" : "opacity-40"}`}>{n}</span>
                  {lt > 0 && <span className={`mt-0.5 text-[0.66rem] font-medium ${on ? "text-house-gold-light" : "text-house-oxblood"}`}>{lt} late</span>}
                </span>
              </button>
              {i < stages.length - 1 && <span aria-hidden className="mx-0.5 shrink-0 text-world-muted/40">›</span>}
            </li>
          );
        })}
      </ol>

      {/* The chosen stage's pieces, side by side */}
      <section aria-label={stages[at].label}>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h3 className="text-[1rem] font-medium">
            {stages[at].label}
            <span className="ml-2 text-[0.84rem] font-normal text-world-muted">
              {list.length} {list.length === 1 ? "piece" : "pieces"}
            </span>
          </h3>
          <p className="text-[0.78rem] text-world-muted">Soonest due first · drag a card onto a stage above to move it</p>
        </div>
        {list.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-world-text/15 px-6 py-12 text-center text-[0.9rem] text-world-muted">Nothing at this stage{who || lateOnly ? " for these filters" : ""}.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {list.map((c) => {
              const d = deadline(c.due, today);
              const tone = c.stage === "SHIPPED" ? "none" : d.tone;
              return (
                <li
                  key={c.id}
                  draggable
                  onDragStart={(e) => {
                    setDrag(c.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => {
                    setDrag(null);
                    setOver(null);
                  }}
                  className={`relative flex cursor-grab flex-col overflow-hidden rounded-[12px] border border-(--admin-line) bg-house-white shadow-[0_1px_2px_rgba(22,18,14,0.05)] transition-[opacity,box-shadow] before:absolute before:inset-y-0 before:left-0 before:w-[3px] hover:shadow-[0_8px_20px_-10px_rgba(22,18,14,0.28)] active:cursor-grabbing ${EDGE[tone]} ${drag === c.id ? "opacity-40" : ""}`}
                >
                  <Link href={open(c.id)} scroll={false} draggable={false} className="flex flex-1 items-center gap-3 p-3 pl-4">
                    {c.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a thumbnail
                      <img src={c.image} alt="" draggable={false} className="size-14 shrink-0 rounded-lg object-cover object-top" />
                    ) : (
                      <span className="size-14 shrink-0 rounded-lg bg-world-text/[0.06]" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[0.9rem] font-medium">{c.customer}</span>
                        <span className="shrink-0 text-[0.72rem] tabular-nums text-world-muted">{c.orderNo}</span>
                      </span>
                      <span className="block truncate text-[0.8rem] text-world-muted" title={c.name}>
                        {c.name}
                      </span>
                      <span className="mt-1 flex min-w-0 items-center gap-1.5 whitespace-nowrap text-[0.74rem]">
                        {c.stage !== "SHIPPED" && <span className={`shrink-0 font-medium ${DUE[d.tone]}`}>{c.due ? d.text : "No date"}</span>}
                        {c.stage !== "SHIPPED" && <span className="text-world-muted/50">·</span>}
                        <span className={`min-w-0 truncate ${c.tailor ? "text-world-muted" : "text-house-gold-deep"}`}>{c.tailor ?? "Unassigned"}</span>
                        {!c.paid && <span className="ml-auto shrink-0 rounded bg-house-gold/12 px-1.5 text-[0.68rem] font-medium text-house-gold-deep">Unpaid</span>}
                      </span>
                    </span>
                  </Link>
                  {next && (
                    <button type="button" onClick={() => move(c.id, next.id)} className="flex min-h-9 items-center justify-between border-t border-(--admin-line) px-4 text-[0.78rem] font-medium text-world-muted transition-colors hover:bg-house-gold/[0.07] hover:text-world-text">
                      Move to {next.label}
                      <span aria-hidden>→</span>
                    </button>
                  )}
                  {c.alterations > 0 && <span className="absolute right-2 top-2 rounded bg-house-oxblood/[0.08] px-1.5 text-[0.66rem] font-medium text-house-oxblood">Alteration</span>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
