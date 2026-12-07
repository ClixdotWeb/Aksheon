"use client";

import Link from "next/link";
import { useState } from "react";
import { saveSegment, deleteSegment } from "@/app/admin/(panel)/customers/actions";
import { matches, RULE_FIELDS, RULE_OPS, RULE_PERIODS, ruleWords, type Rule, type RuleField, type SegCustomer } from "@/lib/segments";
import { ActionForm, SubmitButton } from "../forms";
import { CloseIcon, PlusIcon } from "../icons";
import { buttonClass, card } from "../ui";

const pill = "min-h-10 rounded-[10px] border border-house-gold-deep/30 bg-house-gold/[0.07] px-3 pr-8 text-[0.9rem] font-medium text-world-text outline-none transition-colors hover:border-house-gold-deep/60 focus:border-house-gold-deep";
const blank: Rule = { field: "orders", op: "gt", value: "2", period: "180" };

/**
 * A segment, built as a sentence: "Customers who [bought custom pieces] [more than] [2] times [in the
 * last 6 months]", and more conditions joined by "and". The count updates as it is written.
 */
export function SegmentBuilder({
  segment,
  customers,
  names,
  cities,
  tags,
}: {
  segment: { id?: string; name: string; description: string | null; kind: string; rules: Rule[]; members: number; builtIn: boolean } | null;
  customers: SegCustomer[];
  names: Record<string, string>;
  cities: string[];
  tags: string[];
}) {
  const [name, setName] = useState(segment?.name ?? "");
  const [description, setDescription] = useState(segment?.description ?? "");
  const [kind, setKind] = useState(segment?.kind ?? "RULES");
  const [rules, setRules] = useState<Rule[]>(segment?.rules.length ? segment.rules : [blank]);
  const set = (i: number, patch: Partial<Rule>) => setRules((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const matched = kind === "RULES" ? customers.filter((c) => matches(c, rules)) : [];
  const count = kind === "RULES" ? matched.length : segment?.members ?? 0;
  const consenting = kind === "RULES" ? matched.filter((c) => c.consent).length : null;

  return (
    <section className={`${card} p-5 md:p-6`}>
      <ActionForm action={saveSegment} className="flex flex-col gap-5">
        {segment?.id && <input type="hidden" name="id" value={segment.id} />}
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="rules" value={JSON.stringify(rules)} />
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <label>
            <span className="mb-1.5 block text-[0.8rem] font-medium text-world-text/80">Name</span>
            <input name="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Custom kurta lovers" className="min-h-10 w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] outline-none focus:border-house-gold-deep" />
          </label>
          <label>
            <span className="mb-1.5 block text-[0.8rem] font-medium text-world-text/80">A line about it</span>
            <input name="description" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-10 w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] outline-none focus:border-house-gold-deep" />
          </label>
        </div>

        {!segment?.builtIn && (
          <div className="flex w-fit rounded-[10px] border border-(--admin-line) bg-house-white p-0.5" role="group" aria-label="Kind">
            {[
              ["RULES", "By rules"],
              ["MANUAL", "Chosen by hand"],
            ].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-8 rounded-lg px-3 text-[0.8rem] font-medium ${kind === k ? "bg-house-ink text-house-ivory" : "text-world-muted"}`}>
                {l}
              </button>
            ))}
          </div>
        )}

        {kind === "RULES" ? (
          <div className="flex flex-col gap-3">
            {rules.map((r, i) => {
              const f = RULE_FIELDS[r.field];
              return (
                <div key={i} className="flex flex-wrap items-center gap-2 text-[0.95rem]">
                  <span className="w-24 shrink-0 text-world-muted">{i === 0 ? "Customers who" : "and who"}</span>
                  <select value={r.field} onChange={(e) => {
                    const field = e.target.value as RuleField;
                    const k = RULE_FIELDS[field].kind;
                    set(i, { field, value: k === "bool" ? "yes" : k === "text" ? "" : k === "days" ? "90" : r.value });
                  }} aria-label="About" className={pill}>
                    {Object.entries(RULE_FIELDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                  {(f.kind === "count" || f.kind === "money") && (
                    <select value={r.op} onChange={(e) => set(i, { op: e.target.value as Rule["op"] })} aria-label="How" className={pill}>
                      {Object.entries(RULE_OPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  )}
                  {f.kind === "bool" ? (
                    <select value={r.value} onChange={(e) => set(i, { value: e.target.value })} aria-label="Yes or no" className={pill}>
                      <option value="yes">yes</option>
                      <option value="no">no</option>
                    </select>
                  ) : f.kind === "text" ? (
                    <select value={r.value} onChange={(e) => set(i, { value: e.target.value })} aria-label="Which" className={pill}>
                      <option value="">choose…</option>
                      {(r.field === "city" ? cities : tags).map((x) => <option key={x}>{x}</option>)}
                    </select>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      {f.kind === "money" && <span>₹</span>}
                      <input value={r.value} onChange={(e) => set(i, { value: e.target.value.replace(/[^\d]/g, "") })} inputMode="numeric" aria-label="Number" className={`${pill} w-24 pr-3 tabular-nums`} />
                      <span>{f.kind === "money" ? "" : f.unit}</span>
                    </span>
                  )}
                  {f.periodic && (
                    <select value={r.period} onChange={(e) => set(i, { period: e.target.value as Rule["period"] })} aria-label="When" className={pill}>
                      {Object.entries(RULE_PERIODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  )}
                  {rules.length > 1 && (
                    <button type="button" onClick={() => setRules((all) => all.filter((_, j) => j !== i))} aria-label="Remove condition" className="flex size-8 items-center justify-center rounded-lg text-world-muted hover:bg-world-text/[0.05]">
                      <CloseIcon className="text-[0.75rem]" />
                    </button>
                  )}
                </div>
              );
            })}
            <button type="button" onClick={() => setRules((all) => [...all, { ...blank, field: "spent", op: "gte", value: "50000", period: "all" }])} className="ml-24 inline-flex w-fit items-center gap-1.5 text-[0.82rem] font-medium text-house-gold-deep hover:underline">
              <PlusIcon /> And another condition
            </button>
          </div>
        ) : (
          <p className="rounded-[12px] bg-(--admin-canvas)/60 px-4 py-3 text-[0.86rem] text-world-muted">Choose customers on the All customers tab, then “Add to segment”.</p>
        )}

        <div className="flex flex-wrap items-center gap-4 rounded-[12px] border border-(--admin-line) bg-(--admin-canvas)/40 px-4 py-3" role="status">
          <p>
            <span className="font-display text-[2rem] font-light tabular-nums">{count}</span>
            <span className="ml-2 text-[0.9rem] text-world-muted">{count === 1 ? "customer matches" : "customers match"}</span>
          </p>
          {consenting !== null && <p className="text-[0.82rem] text-world-muted">{consenting} of them agreed to marketing</p>}
          {kind === "RULES" && matched.length > 0 && (
            <p className="w-full truncate text-[0.8rem] text-world-muted">
              {matched.slice(0, 6).map((c) => names[c.id]).join(", ")}
              {matched.length > 6 ? ` and ${matched.length - 6} more` : ""}
            </p>
          )}
          {kind === "RULES" && <p className="w-full text-[0.8rem] text-world-text/80">Customers who {rules.map(ruleWords).join(", and who ")}.</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton disabled={!name.trim()}>{segment?.id ? "Save segment" : "Create segment"}</SubmitButton>
          {segment?.id && (
            <Link href={`/admin/marketing?tab=campaigns&new=1&segment=${segment.id}`} className={buttonClass("outline")}>
              Send campaign to this segment →
            </Link>
          )}
        </div>
      </ActionForm>
      {segment?.id && !segment.builtIn && (
        <ActionForm action={deleteSegment} confirm={{ title: `Remove ${segment.name}?`, body: "The customers stay; only the segment goes.", label: "Remove", danger: true }} className="mt-4 border-t border-(--admin-line) pt-4">
          <input type="hidden" name="id" value={segment.id} />
          <SubmitButton variant="ghost" small>
            Remove segment
          </SubmitButton>
        </ActionForm>
      )}
    </section>
  );
}
