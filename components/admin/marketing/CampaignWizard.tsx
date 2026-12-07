"use client";

import { useState } from "react";
import { saveCampaign } from "@/app/admin/(panel)/marketing/actions";
import { CHANNELS, GOALS, type Channel } from "@/lib/marketing";
import { ActionForm, SubmitButton } from "../forms";
import { CheckIcon } from "../icons";
import { buttonClass, card } from "../ui";

export type WizardAudience = { id: string; name: string; total: number; reach: number };
export type WizardCampaign = {
  id?: string;
  name: string;
  goal: string;
  channel: Channel;
  audience: { segmentId?: string; customerIds?: string[]; everyone?: boolean };
  couponId: string | null;
  message: { subject?: string; body?: string; image?: string; link?: string };
  variantB: { subject?: string; body?: string } | null;
  testShare: number | null;
  scheduledAt: string | null;
  spend: number;
};

const STEPS = ["Goal", "Audience", "Offer", "Channel", "Schedule", "Review"] as const;
const field = "min-h-10 w-full rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] text-world-text outline-none transition-colors focus:border-house-gold-deep";
const label = "mb-1.5 block text-[0.8rem] font-medium text-world-text/80";
const fill = (s: string, code?: string) => s.replace(/\{first\}/g, "Meera").replace(/\{link\}/g, "aksheon.com/c/…").replace(/\{code\}/g, code ?? "CODE").replace(/\{piece\}/g, "Ivory Kurta Set");
const SAMPLE: Record<string, string> = {
  SALES: "Dear {first}, the atelier's new pieces are here, each made to your measure. {link}",
  NEW_COLLECTION: "Dear {first}, a new collection opens at the house today. Be among the first to see it: {link}",
  FESTIVAL: "Dear {first}, for the festival the atelier has prepared something special. Book your fitting early: {link}",
  WIN_BACK: "Dear {first}, we have missed you at the house. Here is what is new, made for you: {link}",
  APPOINTMENTS: "Dear {first}, private appointments at the atelier are open this month. Reserve yours: {link}",
};

/** A campaign, step by step: Goal → Audience → Offer → Channel → Schedule → Review. */
export function CampaignWizard({ campaign, segments, everyone, chosen, coupons, adminEmail }: { campaign: WizardCampaign; segments: WizardAudience[]; everyone: { total: number; reach: number }; chosen: { total: number; reach: number } | null; coupons: { id: string; code: string; summary: string }[]; adminEmail: string }) {
  const [step, setStep] = useState(0);
  const [c, setC] = useState(campaign);
  const [ab, setAb] = useState(Boolean(campaign.variantB?.body));
  const [then, setThen] = useState<"send" | "schedule" | "draft">(campaign.scheduledAt ? "schedule" : "send");
  const [device, setDevice] = useState<Channel>(campaign.channel);
  const set = (patch: Partial<WizardCampaign>) => setC((was) => ({ ...was, ...patch }));
  const msg = (patch: Partial<WizardCampaign["message"]>) => setC((was) => ({ ...was, message: { ...was.message, ...patch } }));
  const coupon = coupons.find((x) => x.id === c.couponId);
  const aud = c.audience.customerIds?.length ? { name: `${c.audience.customerIds.length} chosen customers`, ...(chosen ?? { total: 0, reach: 0 }) } : c.audience.segmentId ? (segments.find((s) => s.id === c.audience.segmentId) ?? { name: "A segment", total: 0, reach: 0 }) : { name: "Everyone who agreed", ...everyone };
  const reach = aud.reach;
  const body = c.message.body ?? "";
  const ready = [Boolean(c.name.trim() && c.goal), reach > 0, true, Boolean(body.trim()), then !== "schedule" || Boolean(c.scheduledAt), true];

  const testHref =
    c.channel === "EMAIL"
      ? `mailto:${adminEmail}?subject=${encodeURIComponent(`[Test] ${c.message.subject || c.name}`)}&body=${encodeURIComponent(fill(body, coupon?.code))}`
      : `https://wa.me/?text=${encodeURIComponent(`[Test] ${fill(body, coupon?.code)}`)}`;

  return (
    <ActionForm action={saveCampaign} className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      {c.id && <input type="hidden" name="id" value={c.id} />}
      <input type="hidden" name="name" value={c.name} />
      <input type="hidden" name="goal" value={c.goal} />
      <input type="hidden" name="channel" value={c.channel} />
      <input type="hidden" name="audience" value={JSON.stringify(c.audience)} />
      <input type="hidden" name="couponId" value={c.couponId ?? ""} />
      <input type="hidden" name="message" value={JSON.stringify(c.message)} />
      <input type="hidden" name="variantB" value={ab ? JSON.stringify(c.variantB ?? {}) : ""} />
      <input type="hidden" name="testShare" value={String(c.testShare ?? 20)} />
      <input type="hidden" name="scheduledAt" value={c.scheduledAt ?? ""} />
      <input type="hidden" name="spend" value={String(c.spend)} />
      <input type="hidden" name="then" value={then} />

      <div className="flex min-w-0 flex-col gap-5">
        {/* The steps, as a line of diamonds */}
        <ol className="flex items-center gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
          {STEPS.map((s, i) => (
            <li key={s} className="flex shrink-0 items-center gap-1">
              <button type="button" onClick={() => setStep(i)} aria-current={step === i ? "step" : undefined} className={`flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-[0.82rem] font-medium transition-colors ${step === i ? "bg-house-ink text-house-ivory" : ready[i] && i < step ? "text-house-moss" : "text-world-muted hover:text-world-text"}`}>
                <span className={`flex size-5 items-center justify-center rounded-full text-[0.68rem] ${step === i ? "bg-house-gold text-house-black" : ready[i] && i < step ? "bg-house-moss/15" : "bg-world-text/[0.07]"}`}>{ready[i] && i < step ? <CheckIcon className="text-[0.6rem]" /> : i + 1}</span>
                {s}
              </button>
              {i < STEPS.length - 1 && <span aria-hidden className="h-px w-4 bg-(--admin-line)" />}
            </li>
          ))}
        </ol>

        <section className={`${card} p-5 md:p-6`}>
          {step === 0 && (
            <div className="flex flex-col gap-5">
              <label>
                <span className={label}>Name (for the team)</span>
                <input value={c.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Diwali bridal appointments" className={field} />
              </label>
              <fieldset>
                <legend className={label}>What is it for?</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {Object.entries(GOALS).map(([k, v]) => (
                    <button key={k} type="button" aria-pressed={c.goal === k} onClick={() => set({ goal: k, message: { ...c.message, body: c.message.body?.trim() ? c.message.body : SAMPLE[k] } })} className={`min-h-12 rounded-[12px] border px-4 text-left text-[0.88rem] transition-colors ${c.goal === k ? "border-house-ink bg-house-ink text-house-ivory" : "border-(--admin-line) bg-house-white hover:border-world-text/25"}`}>
                      {v}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-3">
              <p className={label}>Who should receive it?</p>
              {chosen && (
                <Choice on={Boolean(c.audience.customerIds?.length)} onClick={() => set({ audience: { customerIds: campaign.audience.customerIds } })} title={`The ${campaign.audience.customerIds?.length} customers you chose`} note={`${chosen.reach} of them agreed to marketing`} />
              )}
              <Choice on={!c.audience.segmentId && !c.audience.customerIds?.length} onClick={() => set({ audience: { everyone: true } })} title="Everyone who agreed to hear from the house" note={`${everyone.reach} of ${everyone.total} customers`} />
              {segments.map((s) => (
                <Choice key={s.id} on={c.audience.segmentId === s.id} onClick={() => set({ audience: { segmentId: s.id } })} title={s.name} note={`${s.reach} of ${s.total} agreed to marketing`} />
              ))}
              <p className={`mt-2 rounded-[12px] px-4 py-3 text-[0.95rem] ${reach ? "bg-house-moss/[0.08]" : "bg-house-oxblood/[0.06]"}`} role="status">
                This will reach <span className="font-display text-[1.5rem] font-light tabular-nums">{reach.toLocaleString("en-IN")}</span> {reach === 1 ? "customer" : "customers"}
                <span className="block text-[0.78rem] text-world-muted">{reach ? `Only those who agreed to marketing${aud.total > reach ? `: ${aud.total - reach} others are left out` : ""}.` : "Nobody here has agreed to marketing yet. Consent is recorded at checkout, or on a customer's profile."}</span>
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-3">
              <p className={label}>An offer with it?</p>
              <Choice on={!c.couponId} onClick={() => set({ couponId: null })} title="No offer" note="Just the message" />
              {coupons.map((x) => (
                <Choice key={x.id} on={c.couponId === x.id} onClick={() => set({ couponId: x.id })} title={x.code} note={x.summary} />
              ))}
              <p className="text-[0.78rem] text-world-muted">Write {"{code}"} in the message to place the code. New coupons are made in the Coupons tab.</p>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(Object.keys(CHANNELS) as Channel[]).map((k) => (
                  <button key={k} type="button" aria-pressed={c.channel === k} onClick={() => { set({ channel: k }); setDevice(k); }} className={`min-h-11 rounded-[10px] border text-[0.84rem] font-medium transition-colors ${c.channel === k ? "border-house-ink bg-house-ink text-house-ivory" : "border-(--admin-line) bg-house-white hover:border-world-text/25"}`}>
                    {CHANNELS[k]}
                  </button>
                ))}
              </div>
              {(c.channel === "EMAIL" || c.channel === "PUSH") && (
                <label>
                  <span className={label}>{c.channel === "EMAIL" ? "Subject" : "Title"}</span>
                  <input value={c.message.subject ?? ""} onChange={(e) => msg({ subject: e.target.value })} placeholder="e.g. Your Diwali fitting awaits" className={field} />
                </label>
              )}
              <label>
                <span className={label}>Message</span>
                <textarea rows={5} value={body} onChange={(e) => msg({ body: e.target.value })} className={`${field} py-2.5 leading-relaxed`} />
                <span className="mt-1 flex justify-between text-[0.74rem] text-world-muted">
                  <span>{"{first}"} their first name · {"{link}"} a tracked link · {"{code}"} the coupon</span>
                  <span className={c.channel === "SMS" && body.length > 160 ? "text-house-oxblood" : ""}>{body.length}{c.channel === "SMS" ? " / 160" : ""}</span>
                </span>
              </label>
              <div className="rounded-[12px] border border-(--admin-line) p-4">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span>
                    <span className="block text-[0.9rem] font-medium">A/B test</span>
                    <span className="block text-[0.78rem] text-world-muted">Two versions to a few; the one that sells more goes to everyone else.</span>
                  </span>
                  <input type="checkbox" checked={ab} onChange={(e) => setAb(e.target.checked)} className="size-4 accent-[var(--house-ink)]" />
                </label>
                {ab && (
                  <div className="mt-4 flex flex-col gap-3 border-t border-(--admin-line) pt-4">
                    {c.channel === "EMAIL" && <input value={c.variantB?.subject ?? ""} onChange={(e) => set({ variantB: { ...c.variantB, subject: e.target.value } })} placeholder="Version B subject" className={field} />}
                    <textarea rows={4} value={c.variantB?.body ?? ""} onChange={(e) => set({ variantB: { ...c.variantB, body: e.target.value } })} placeholder="Version B message" className={`${field} py-2.5`} />
                    <label className="flex items-center gap-2 text-[0.84rem]">
                      Test on
                      <select value={c.testShare ?? 20} onChange={(e) => set({ testShare: Number(e.target.value) })} className="min-h-9 rounded-lg border border-world-text/[0.14] bg-house-white px-2">
                        {[10, 20, 30, 40].map((n) => <option key={n} value={n}>{n}%</option>)}
                      </select>
                      of the audience ({Math.round((reach * (c.testShare ?? 20)) / 100)} people), half each
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="flex flex-col gap-3">
              <Choice on={then === "send"} onClick={() => setThen("send")} title="Send now" note="As soon as you confirm on the next step" />
              <Choice on={then === "schedule"} onClick={() => setThen("schedule")} title="Schedule" note="Choose the day and time (India)" />
              {then === "schedule" && <input type="datetime-local" value={c.scheduledAt ?? ""} onChange={(e) => set({ scheduledAt: e.target.value })} className={`${field} max-w-xs`} />}
              <Choice on={then === "draft"} onClick={() => setThen("draft")} title="Keep as a draft" note="Finish it later" />
              <label className="mt-2">
                <span className={label}>What it costs to send (₹, optional)</span>
                <input value={c.spend || ""} onChange={(e) => set({ spend: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })} inputMode="numeric" placeholder="e.g. 4000" className={`${field} max-w-xs`} />
                <span className="mt-1 block text-[0.74rem] text-world-muted">For the return on spend in Results.</span>
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="flex flex-col gap-4">
              <dl className="divide-y divide-(--admin-line) text-[0.9rem]">
                {[
                  ["Name", c.name || "—"],
                  ["Goal", GOALS[c.goal as keyof typeof GOALS] ?? c.goal],
                  ["Audience", `${aud.name} · reaches ${reach}`],
                  ["Offer", coupon ? `${coupon.code}: ${coupon.summary}` : "None"],
                  ["Channel", `${CHANNELS[c.channel]}${ab ? ` · A/B test on ${c.testShare ?? 20}%` : ""}`],
                  ["When", then === "send" ? "Now" : then === "schedule" ? (c.scheduledAt ? new Date(c.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Choose a time") : "Draft"],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[7rem_1fr] gap-3 py-2.5">
                    <dt className="text-world-muted">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {ready.slice(0, 5).some((x) => !x) && <p className="text-[0.84rem] text-house-oxblood">Something is missing: {STEPS.filter((_, i) => i < 5 && !ready[i]).join(", ")}.</p>}
              <p className="rounded-[12px] bg-(--admin-canvas)/70 p-3 text-[0.8rem] leading-relaxed text-world-muted">Each message is recorded for every customer reached and handed to the connected messaging service. Until WhatsApp Business, email or SMS is connected in Settings, use “Send test to myself” and the audience list to send by hand.</p>
              <div className="flex flex-wrap gap-2">
                <a href={testHref} target="_blank" rel="noreferrer" className={buttonClass("outline")}>
                  Send test to myself
                </a>
                <SubmitButton disabled={then !== "draft" && ready.slice(0, 5).some((x) => !x)}>{then === "send" ? `Send to ${reach}` : then === "schedule" ? "Schedule" : "Save draft"}</SubmitButton>
              </div>
            </div>
          )}
        </section>

        <div className="flex justify-between">
          <button type="button" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} className={buttonClass("ghost")}>
            Back
          </button>
          {step < 5 && (
            <button type="button" onClick={() => setStep(step + 1)} className={buttonClass("primary")}>
              Next: {STEPS[step + 1]}
            </button>
          )}
        </div>
      </div>

      {/* How it will look */}
      <aside className="flex flex-col gap-3 xl:sticky xl:top-24 xl:self-start">
        <div className="flex items-center justify-between">
          <p className="text-[0.9rem] font-medium">Preview</p>
          <div className="flex rounded-[10px] border border-(--admin-line) bg-house-white p-0.5" role="group" aria-label="Preview as">
            {(["WHATSAPP", "EMAIL", "PUSH"] as Channel[]).map((d) => (
              <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`min-h-7 rounded-lg px-2.5 text-[0.74rem] font-medium ${device === d ? "bg-house-ink text-house-ivory" : "text-world-muted"}`}>
                {d === "PUSH" ? "Phone" : CHANNELS[d]}
              </button>
            ))}
          </div>
        </div>
        <Preview channel={device} subject={c.message.subject} body={fill(body || "Your message appears here.", coupon?.code)} />
        {ab && c.variantB?.body && (
          <>
            <p className="text-[0.78rem] font-medium text-world-muted">Version B</p>
            <Preview channel={device} subject={c.variantB.subject} body={fill(c.variantB.body, coupon?.code)} />
          </>
        )}
      </aside>
    </ActionForm>
  );
}

function Choice({ on, onClick, title, note }: { on: boolean; onClick: () => void; title: string; note: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`flex w-full items-center gap-3 rounded-[12px] border px-4 py-3 text-left transition-colors ${on ? "border-house-gold-deep bg-house-gold/[0.08]" : "border-(--admin-line) bg-house-white hover:border-world-text/25"}`}>
      <span className={`flex size-4 shrink-0 items-center justify-center rounded-full border ${on ? "border-house-ink bg-house-ink" : "border-world-text/30"}`}>{on && <span className="size-1.5 rounded-full bg-house-ivory" />}</span>
      <span className="min-w-0">
        <span className="block text-[0.9rem] font-medium">{title}</span>
        <span className="block text-[0.78rem] text-world-muted">{note}</span>
      </span>
    </button>
  );
}

/** The message as WhatsApp, an inbox, or a phone's lock screen would show it. */
function Preview({ channel, subject, body }: { channel: Channel; subject?: string; body: string }) {
  if (channel === "EMAIL")
    return (
      <div className="overflow-hidden rounded-[14px] border border-(--admin-line) bg-house-white">
        <div className="border-b border-(--admin-line) px-4 py-2 text-[0.72rem] text-world-muted">Inbox</div>
        <div className="flex gap-3 border-b border-(--admin-line) bg-house-gold/[0.05] px-4 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-house-ink font-display text-[1rem] text-house-gold">A</span>
          <div className="min-w-0 flex-1">
            <p className="flex justify-between text-[0.84rem]"><span className="font-semibold">Akshéon</span><span className="text-[0.72rem] text-world-muted">now</span></p>
            <p className="truncate text-[0.84rem] font-medium">{subject || "From the House of Akshat Nair"}</p>
            <p className="truncate text-[0.8rem] text-world-muted">{body}</p>
          </div>
        </div>
        <div className="px-6 py-6">
          <p className="text-center font-display text-[1.4rem] tracking-[0.12em] text-house-gold-deep">AKSHÉON</p>
          <p className="mt-4 whitespace-pre-line text-[0.88rem] leading-relaxed">{body}</p>
        </div>
      </div>
    );
  if (channel === "PUSH" || channel === "SMS")
    return (
      <div className="rounded-[24px] bg-gradient-to-b from-house-umber-deep to-house-black p-5">
        <p className="text-center text-[2.4rem] font-light leading-none text-house-ivory/90">10:41</p>
        <p className="mb-5 text-center text-[0.72rem] text-house-ivory/60">Saturday, 7 November</p>
        <div className="rounded-[14px] bg-house-white/85 p-3 backdrop-blur">
          <p className="flex justify-between text-[0.7rem] text-world-muted"><span className="font-semibold uppercase tracking-[0.06em]">{channel === "SMS" ? "Messages · AKSHEON" : "Akshéon"}</span><span>now</span></p>
          {subject && channel === "PUSH" && <p className="mt-0.5 text-[0.84rem] font-semibold">{subject}</p>}
          <p className="mt-0.5 line-clamp-3 text-[0.82rem]">{body}</p>
        </div>
      </div>
    );
  return (
    <div className="rounded-[14px] bg-[#efeae2] p-4">
      <div className="mb-3 flex items-center gap-2 rounded-[10px] bg-house-white/80 px-3 py-2">
        <span className="flex size-8 items-center justify-center rounded-full bg-house-ink font-display text-[0.9rem] text-house-gold">A</span>
        <span className="text-[0.84rem] font-semibold">Akshéon</span>
        <span className="ml-auto text-[0.68rem] text-world-muted">Business account</span>
      </div>
      <div className="ml-auto max-w-[85%] rounded-[10px] rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[0.86rem] shadow-sm">
        <p className="whitespace-pre-line leading-relaxed">{body}</p>
        <p className="mt-1 text-right text-[0.64rem] text-world-muted">10:41 ✓✓</p>
      </div>
    </div>
  );
}
