"use client";

import { formatINR } from "@/lib/format";
import { optionsOf, type Picked } from "@/lib/personalise";
import type { Product } from "@/lib/types";

/**
 * The piece's customisation (CLAUDE.md §4.4: made to the client's wish), under the size: each option
 * a row of choices like the sizes, or a line for their own words. What a choice adds is said beside
 * it; the total with the choices is said below.
 */
export function PersonaliseFields({ product, picked, onChange, missing, blocked = new Map(), problem }: { product: Product; picked: Picked; onChange: (id: string, value: string) => void; missing: string[]; /** "optionId=choice" → why it may not be chosen now */ blocked?: Map<string, string>; /** A rule the choices break, in words. */ problem?: string }) {
  const options = optionsOf(product);
  if (!options.length) return null;
  const set = onChange;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex items-baseline justify-between gap-4 border-t border-world-text/15 pt-6">
        <p className="label-caps text-[0.68rem]">Make it yours</p>
        <p className="text-[0.82rem] text-world-muted">Crafted to your choices in the atelier</p>
      </div>
      {options.map((o) => {
        const need = missing.includes(o.id);
        return (
          <fieldset key={o.id} id={`opt-${o.id}`} aria-describedby={need ? `opt-${o.id}-need` : undefined}>
            <legend className="label-caps text-[0.66rem] text-world-muted">
              {o.name}
              {o.required && <span className="normal-case tracking-normal"> · required</span>}
            </legend>
            {o.hint && <p className="mt-1.5 text-[0.84rem] text-world-muted">{o.hint}</p>}
            {o.kind === "choice" ? (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {o.choices.map((c) => {
                  const on = picked[o.id] === c.label;
                  const why = !on ? blocked.get(`${o.id}=${c.label}`) : undefined;
                  return (
                    <button
                      key={c.label}
                      type="button"
                      aria-pressed={on}
                      disabled={Boolean(why)}
                      title={why}
                      onClick={() => set(o.id, on && !o.required ? "" : c.label)}
                      className={`inline-flex min-h-11 items-center gap-2.5 border px-4 text-[0.86rem] transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-35 disabled:line-through ${c.image ? "pl-1.5" : ""} ${on ? "border-world-text bg-world-text text-world-bg" : "border-world-text/35 text-world-text hover:border-world-text"}`}
                    >
                      {c.image && (
                        // eslint-disable-next-line @next/next/no-img-element -- a small swatch
                        <img src={c.image} alt="" className="size-8 rounded-full object-cover" />
                      )}
                      {c.label}
                      {c.price > 0 && <span className={`ml-2 text-[0.78rem] tabular-nums ${on ? "opacity-80" : "text-world-muted"}`}>+ {formatINR(c.price)}</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <label className="mt-3 block">
                <span className="sr-only">{o.name}</span>
                <input
                  value={picked[o.id] ?? ""}
                  onChange={(e) => set(o.id, e.target.value.slice(0, o.maxLength ?? 40))}
                  maxLength={o.maxLength ?? 40}
                  placeholder={o.maxLength ? `Up to ${o.maxLength} characters` : "Your words"}
                  className="min-h-11 w-full border-b border-world-text/35 bg-transparent text-[0.98rem] tracking-[0.04em] text-world-text outline-none transition-colors placeholder:text-world-muted/70 focus:border-world-text"
                />
                <span className="mt-1.5 flex justify-between text-[0.78rem] text-world-muted">
                  <span>{o.price ? `Adds ${formatINR(o.price)}` : ""}</span>
                  <span className="tabular-nums">
                    {(picked[o.id] ?? "").length} / {o.maxLength ?? 40}
                  </span>
                </span>
              </label>
            )}
            {need && (
              <p id={`opt-${o.id}-need`} role="status" className="mt-2 text-[0.86rem] text-world-text">
                Please choose {o.name.toLowerCase()}.
              </p>
            )}
          </fieldset>
        );
      })}
      {problem && (
        <p role="status" className="text-[0.88rem] text-world-text">
          {problem}
        </p>
      )}
    </div>
  );
}
