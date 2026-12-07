"use client";

import { useState, useTransition } from "react";
import { deleteRule, saveRule, toggleRule } from "@/app/admin/(panel)/custom/studio-actions";
import { EFFECT_LABEL, ruleText, testRules, TYPE_LABEL, TYPE_ORDER, type LibOption, type LibRule, type OptionTypeId, type RuleEffect } from "@/lib/customize";
import { CheckIcon, CloseIcon, TrashIcon } from "../icons";
import { toast } from "../toast";
import { buttonClass, card } from "../ui";

const pill = "min-h-10 rounded-[10px] border border-house-gold-deep/30 bg-house-gold/[0.07] px-3 pr-8 text-[0.9rem] font-medium text-world-text outline-none transition-colors hover:border-house-gold-deep/60 focus:border-house-gold-deep";
const toForm = (o: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) fd.append(k, v);
  return fd;
};

/** Rules in plain sentences: build one, switch them on and off, and test any combination. */
export function RulesStudio({ options, rules }: { options: LibOption[]; rules: LibRule[] }) {
  const byId = new Map(options.map((o) => [o.id, o]));
  const types = TYPE_ORDER.filter((t) => options.some((o) => o.type === t));
  const [ifType, setIfType] = useState<OptionTypeId>(types.includes("FABRIC") ? "FABRIC" : types[0]);
  const [ifId, setIfId] = useState("");
  const [effect, setEffect] = useState<RuleEffect>("BLOCK");
  const [thenType, setThenType] = useState<OptionTypeId>(types.includes("EMBROIDERY") ? "EMBROIDERY" : types[0]);
  const [thenId, setThenId] = useState("");
  const [pending, start] = useTransition();
  const of = (t: OptionTypeId) => options.filter((o) => o.type === t);
  const run = (fn: () => Promise<{ ok: boolean; message: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      toast(r.message, r.ok);
      if (r.ok) after?.();
    });
  const draft = ifId && thenId ? ruleText({ ifOptionId: ifId, effect, thenOptionId: thenId }, byId) : null;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-6">
        {/* Build a rule, as a sentence */}
        <section className={`${card} p-5 md:p-6`}>
          <h2 className="text-[0.95rem] font-medium">New rule</h2>
          <p className="mt-1 text-[0.8rem] text-world-muted">Read it as a sentence. The shop greys out what is not allowed, and the order is checked again when placed.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[0.95rem] leading-loose">
            <span>If</span>
            <select value={ifType} onChange={(e) => { setIfType(e.target.value as OptionTypeId); setIfId(""); }} aria-label="Kind" className={pill}>
              {types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
            </select>
            <span>is</span>
            <select value={ifId} onChange={(e) => setIfId(e.target.value)} aria-label="Option" className={pill}>
              <option value="">choose…</option>
              {of(ifType).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <span>, then</span>
            <select value={effect} onChange={(e) => setEffect(e.target.value as RuleEffect)} aria-label="Then" className={pill}>
              {(Object.keys(EFFECT_LABEL) as RuleEffect[]).map((x) => <option key={x} value={x}>{EFFECT_LABEL[x]}</option>)}
            </select>
            <select value={thenType} onChange={(e) => { setThenType(e.target.value as OptionTypeId); setThenId(""); }} aria-label="Kind" className={pill}>
              {types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
            </select>
            <select value={thenId} onChange={(e) => setThenId(e.target.value)} aria-label="Option" className={pill}>
              <option value="">choose…</option>
              {of(thenType).filter((o) => o.id !== ifId).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-(--admin-line) pt-4">
            <p className="text-[0.86rem] text-world-muted">{draft ?? "Choose both options to read the rule."}</p>
            <button type="button" disabled={!draft || pending} onClick={() => run(() => saveRule(toForm({ ifOptionId: ifId, effect, thenOptionId: thenId })), () => { setIfId(""); setThenId(""); })} className={buttonClass("primary")}>
              Add rule
            </button>
          </div>
        </section>

        {/* The rules */}
        <section className={card}>
          <header className="flex min-h-[3.25rem] items-center justify-between border-b border-(--admin-line) px-5 md:px-6">
            <h2 className="text-[0.95rem] font-medium">Rules</h2>
            <span className="text-[0.8rem] text-world-muted">{rules.filter((r) => r.enabled).length} of {rules.length} on</span>
          </header>
          {rules.length === 0 ? (
            <p className="px-6 py-10 text-center text-[0.88rem] text-world-muted">No rules yet. Every option can be combined with every other.</p>
          ) : (
            <ul>
              {rules.map((r) => (
                <li key={r.id} className="flex items-center gap-4 border-b border-(--admin-line) px-5 py-3.5 last:border-0 md:px-6">
                  <span aria-hidden className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-[0.85rem] ${r.effect === "BLOCK" ? "bg-house-oxblood/[0.08] text-house-oxblood" : "bg-house-moss/10 text-house-moss"}`}>
                    {r.effect === "BLOCK" ? <CloseIcon /> : <CheckIcon />}
                  </span>
                  <p className={`min-w-0 flex-1 text-[0.9rem] ${r.enabled ? "" : "text-world-muted line-through decoration-world-text/25"}`}>{ruleText(r, byId)}</p>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={r.enabled}
                    aria-label="Rule on"
                    disabled={pending}
                    onClick={() => run(() => toggleRule(toForm({ id: r.id, on: r.enabled ? "0" : "1" })))}
                    className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${r.enabled ? "bg-house-ink" : "bg-world-text/15"}`}
                  >
                    <span className={`absolute left-0.5 top-0.5 size-4 rounded-full bg-house-white shadow transition-transform ${r.enabled ? "translate-x-4" : ""}`} />
                  </button>
                  <button type="button" disabled={pending} onClick={() => window.confirm("Remove this rule?") && run(() => deleteRule(toForm({ id: r.id })))} aria-label="Remove rule" className="flex size-8 items-center justify-center rounded-lg text-world-muted hover:bg-house-oxblood/[0.06] hover:text-house-oxblood">
                    <TrashIcon className="text-[0.85rem]" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Tester options={options} rules={rules} />
    </div>
  );
}

/** Choose one of each kind and see whether it may be made, and which rule decides. */
function Tester({ options, rules }: { options: LibOption[]; rules: LibRule[] }) {
  const byId = new Map(options.map((o) => [o.id, o]));
  const [pick, setPick] = useState<Partial<Record<OptionTypeId, string>>>({});
  const chosen = Object.values(pick).filter((x): x is string => Boolean(x));
  const result = testRules(rules, chosen);
  return (
    <section className={`${card} self-start p-5 md:p-6 xl:sticky xl:top-24`}>
      <h2 className="text-[0.95rem] font-medium">Try a combination</h2>
      <p className="mt-1 text-[0.8rem] text-world-muted">Pick what a client might choose.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {TYPE_ORDER.filter((t) => options.some((o) => o.type === t)).map((t) => (
          <label key={t} className="text-[0.76rem] text-world-muted">
            {TYPE_LABEL[t]}
            <select value={pick[t] ?? ""} onChange={(e) => setPick((was) => ({ ...was, [t]: e.target.value }))} className="mt-1 min-h-9 w-full rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-[0.84rem] text-world-text outline-none focus:border-house-gold-deep">
              <option value="">—</option>
              {options.filter((o) => o.type === t).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
        ))}
      </div>
      <div className={`mt-5 rounded-[12px] p-4 ${chosen.length === 0 ? "bg-(--admin-canvas)/60" : result.allowed ? "bg-house-moss/[0.08]" : "bg-house-oxblood/[0.06]"}`} role="status">
        {chosen.length === 0 ? (
          <p className="text-[0.86rem] text-world-muted">Choose a few options above.</p>
        ) : result.allowed ? (
          <>
            <p className="flex items-center gap-2 text-[0.95rem] font-medium text-house-moss"><CheckIcon /> Allowed</p>
            <p className="mt-1 text-[0.82rem] text-world-muted">{result.applied.length ? `Checked against: ${result.applied.map((r) => ruleText(r, byId)).join(" ")}` : "No rule concerns these options."}</p>
          </>
        ) : (
          <>
            <p className="flex items-center gap-2 text-[0.95rem] font-medium text-house-oxblood"><CloseIcon /> Not allowed</p>
            <ul className="mt-1 text-[0.84rem]">
              {result.broken.map((r) => <li key={r.id}>Decided by: {ruleText(r, byId)}</li>)}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
