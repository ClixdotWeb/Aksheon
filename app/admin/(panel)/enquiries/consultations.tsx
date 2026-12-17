import Link from "next/link";
import type { Prisma } from "@/lib/generated/prisma/client";
import { db } from "@/lib/db";
import { getAllProfessionals } from "@/lib/cms";
import { loadCatalogue } from "@/lib/commerce/catalogue";
import { CONSULTATION_MODES, CONSULTATION_STATUS, upcomingSince, writeSlot } from "@/lib/consultation";
import { ago } from "@/lib/admin/format";
import { ActionForm, Input, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { EnquiriesIcon } from "@/components/admin/icons";
import { ButtonLink, card, EmptyState, eyebrow, StatusBadge } from "@/components/admin/ui";
import { updateConsultation } from "./actions";

type SP = Record<string, string | string[] | undefined>;
const IST = "Asia/Kolkata";
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/**
 * Online consultations booked from The Style, as an inbox: upcoming first, then past and cancelled.
 * Opening one shows the brief, and the form to confirm it, give the stylist and video link, and build
 * the curated edit the customer sees on their page.
 */
export async function Consultations({ sp }: { sp: SP }) {
  const view = ["past", "cancelled"].includes(one(sp.view)) ? one(sp.view) : "upcoming";
  const since = upcomingSince();
  const where: Prisma.ConsultationWhereInput =
    view === "cancelled" ? { status: "CANCELLED" } : view === "past" ? { status: { not: "CANCELLED" }, OR: [{ status: "COMPLETED" }, { startsAt: { lt: since } }] } : { status: { in: ["REQUESTED", "CONFIRMED"] }, startsAt: { gte: since } };
  const [rows, counts, open] = await Promise.all([
    db.consultation.findMany({ where, orderBy: { startsAt: view === "upcoming" ? "asc" : "desc" }, take: 100 }),
    Promise.all([
      db.consultation.count({ where: { status: { in: ["REQUESTED", "CONFIRMED"] }, startsAt: { gte: since } } }),
      db.consultation.count({ where: { status: "REQUESTED", startsAt: { gte: since } } }),
    ]),
    one(sp.open) ? db.consultation.findUnique({ where: { code: one(sp.open) } }) : null,
  ]);
  const [upcoming, toConfirm] = counts;
  const link = (change: Record<string, string | null>) => {
    const q = new URLSearchParams({ tab: "consultations" });
    if (view !== "upcoming") q.set("view", view);
    if (open) q.set("open", open.code);
    for (const [k, v] of Object.entries(change)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    return `/admin/enquiries?${q}`;
  };
  const views = [
    { id: "upcoming", label: "Upcoming", count: upcoming },
    { id: "past", label: "Past" },
    { id: "cancelled", label: "Cancelled" },
  ];

  return (
    <div className={`${card} grid overflow-hidden lg:h-[calc(100svh-13rem)] lg:min-h-[34rem] lg:grid-cols-[minmax(19rem,25rem)_minmax(0,1fr)]`}>
      {/* The list */}
      <section aria-label="Consultations" className={`flex min-h-0 flex-col border-(--admin-line) lg:border-r ${open ? "max-lg:hidden" : ""}`}>
        <nav aria-label="Show" className="flex gap-1 overflow-x-auto border-b border-(--admin-line) px-3 py-2.5 [scrollbar-width:none]">
          {views.map((v) => {
            const on = view === v.id;
            return (
              <Link
                key={v.id}
                href={link({ view: v.id === "upcoming" ? null : v.id, open: null })}
                scroll={false}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[0.8rem] font-medium transition-colors ${on ? "bg-house-ink text-house-ivory" : "text-world-muted hover:bg-world-text/[0.05] hover:text-world-text"}`}
              >
                {v.label}
                {v.count !== undefined && <span className={`tabular-nums ${on ? "text-house-ivory/70" : "text-world-muted/70"}`}>{v.count}</span>}
              </Link>
            );
          })}
          {toConfirm > 0 && <span className="ml-auto flex shrink-0 items-center px-2 text-[0.74rem] font-medium text-house-gold-deep">{toConfirm} to confirm</span>}
        </nav>
        {rows.length === 0 ? (
          <EmptyState compact icon={<EnquiriesIcon />} title="No consultations here" body={view === "upcoming" ? "Consultations booked from The Style arrive here." : "Nothing in this view yet."} />
        ) : (
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {rows.map((c) => {
              const on = open?.id === c.id;
              const w = writeSlot(c.startsAt.toISOString(), IST);
              const fresh = c.status === "REQUESTED";
              return (
                <li key={c.id} className="border-b border-(--admin-line) last:border-0">
                  <Link href={link({ open: c.code })} scroll={false} aria-current={on ? "true" : undefined} className={`relative flex gap-3 px-4 py-3.5 transition-colors ${on ? "bg-house-gold/[0.09]" : "hover:bg-house-ivory"}`}>
                    {on && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-house-gold-deep" />}
                    <span className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-world-text/[0.05] py-1.5 text-world-text">
                      <span className="text-[0.66rem] uppercase text-world-muted">{c.startsAt.toLocaleDateString("en-IN", { timeZone: IST, month: "short" })}</span>
                      <span className="font-display text-[1.2rem] leading-none">{c.startsAt.toLocaleDateString("en-IN", { timeZone: IST, day: "numeric" })}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className={`min-w-0 flex-1 truncate text-[0.9rem] ${fresh ? "font-semibold" : ""}`}>{c.name}</span>
                        <span className="shrink-0 text-[0.72rem] text-world-muted">{w.time}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[0.82rem] text-world-muted">
                        {c.mode === "VIDEO" ? "Video" : "Phone"} · {c.occasion}
                        {c.followUpOf ? " · follow-up" : ""}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <StatusBadge map={CONSULTATION_STATUS} value={c.status} />
                        <span className="text-[0.7rem] text-world-muted">booked {ago(c.createdAt)}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* The open consultation */}
      <section aria-label="Consultation" className={`min-h-0 overflow-y-auto ${open ? "" : "max-lg:hidden"}`}>
        {!open ? (
          <div className="flex h-full flex-col items-center justify-center px-8 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-house-gold/12 text-[1.5rem] text-house-gold-deep">
              <EnquiriesIcon />
            </span>
            <p className="mt-4 font-display text-[1.5rem] font-light">Choose a consultation</p>
            <p className="mt-1 max-w-xs text-[0.86rem] text-world-muted">{toConfirm ? `${toConfirm} waiting to be confirmed.` : "Nothing waiting to be confirmed."}</p>
          </div>
        ) : (
          <Detail c={open} back={link({ open: null })} />
        )}
      </section>
    </div>
  );
}

async function Detail({ c, back }: { c: NonNullable<Awaited<ReturnType<typeof db.consultation.findUnique>>>; back: string }) {
  const [stylists, catalogue] = await Promise.all([getAllProfessionals(), loadCatalogue()]);
  const ist = writeSlot(c.startsAt.toISOString(), IST);
  const theirs = writeSlot(c.startsAt.toISOString(), c.timeZone);
  let picked: string[] = [];
  try {
    picked = JSON.parse(c.editSlugs ?? "[]");
  } catch {}
  const facts = [
    ["When (India)", `${ist.day}, ${ist.time}`],
    ...(c.timeZone !== IST ? [[`Their time (${c.timeZone})`, `${theirs.day}, ${theirs.time}`]] : []),
    ["Call", CONSULTATION_MODES.find((m) => m.id === c.mode)?.label ?? c.mode],
    ["Occasion", c.occasion],
    ["Date of the occasion", c.eventDate ?? "—"],
    ["Budget", c.budget ?? "—"],
    ["Size", c.size ?? "—"],
    ["Phone", c.phone ?? "—"],
  ];

  return (
    <article key={c.id} className="mx-auto flex max-w-[46rem] flex-col gap-7 px-5 py-6 md:px-8 md:py-7">
      <Link href={back} scroll={false} className="inline-flex items-center gap-1 text-[0.8rem] font-medium text-world-muted hover:text-world-text lg:hidden">
        ‹ All consultations
      </Link>
      <header className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[1.6rem] font-light leading-tight">{c.name}</h2>
          <p className="mt-1 text-[0.86rem] text-world-muted">
            {c.email}
            {c.followUpOf && (
              <>
                {" · "}follow-up of{" "}
                <Link href={`/admin/enquiries?tab=consultations&view=past&open=${c.followUpOf}`} className="underline underline-offset-2">
                  an earlier consultation
                </Link>
              </>
            )}
          </p>
        </div>
        <StatusBadge map={CONSULTATION_STATUS} value={c.status} />
      </header>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/the-style/consultation/${c.code}`} external small>
          Open the customer&rsquo;s page
        </ButtonLink>
        <ButtonLink href={`mailto:${c.email}?subject=${encodeURIComponent("Your style consultation with Akshéon")}`} external small>
          Email {c.name.split(" ")[0]}
        </ButtonLink>
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border border-(--admin-line) bg-(--admin-line) sm:grid-cols-3">
        {facts.map(([k, v]) => (
          <div key={k} className="min-w-0 bg-house-white px-4 py-3">
            <dt className="text-[0.72rem] text-world-muted">{k}</dt>
            <dd className="mt-0.5 text-[0.88rem] font-medium text-world-text">{v}</dd>
          </div>
        ))}
      </dl>
      {(c.preferences || c.references) && (
        <div>
          <p className={`${eyebrow} mb-2`}>Their brief</p>
          {c.preferences && <p className="whitespace-pre-line text-[0.95rem] leading-[1.7]">{c.preferences}</p>}
          {c.references && (
            <p className="mt-2 break-all text-[0.88rem]">
              {/^https?:\/\//.test(c.references) ? (
                <a href={c.references} target="_blank" rel="noopener noreferrer" className="text-house-gold-deep underline underline-offset-2">
                  {c.references}
                </a>
              ) : (
                c.references
              )}
            </p>
          )}
        </div>
      )}

      <ActionForm action={updateConsultation} className="flex flex-col gap-5 rounded-[14px] border border-(--admin-line) bg-(--admin-canvas)/35 p-4 md:p-5">
        <input type="hidden" name="id" value={c.id} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Select label="Status" name="status" defaultValue={c.status} options={Object.entries(CONSULTATION_STATUS).map(([k, v]) => [k, v.label] as const)} hint="Confirm it once the time is settled." />
          <Select label="Stylist" name="stylistSlug" defaultValue={c.stylistSlug ?? ""} placeholder="Not yet chosen" options={stylists.map((p) => [p.slug, p.name] as const)} />
        </div>
        {c.mode === "VIDEO" && <Input label="Video call link" name="meetingUrl" defaultValue={c.meetingUrl ?? ""} placeholder="https://meet.google.com/…" hint="Shown to the customer as “Join the video call”." />}
        <fieldset>
          <legend className="mb-1.5 text-[0.8rem] font-medium text-world-text/80">The curated edit</legend>
          <p className="mb-2 text-[0.78rem] text-world-muted">The pieces chosen for them (up to 12). They appear on their page, each ready to add to the bag.</p>
          <div className="grid max-h-60 gap-x-4 overflow-y-auto rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 py-2 sm:grid-cols-2">
            {catalogue.map((p) => (
              <label key={p.slug} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[0.86rem]">
                <input type="checkbox" name="edit" value={p.slug} defaultChecked={picked.includes(p.slug)} className="size-4 shrink-0 accent-[var(--house-ink)]" />
                <span className="truncate">{p.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Textarea label="A note with the edit" name="editNote" rows={3} defaultValue={c.editNote ?? ""} placeholder="How to wear them, and why they suit the occasion" hint="The customer reads this above the pieces." />
        <Textarea label="Notes for the team" name="notes" rows={3} defaultValue={c.notes ?? ""} hint="Only the team sees these." />
        <div className="flex justify-end">
          <SubmitButton>Save</SubmitButton>
        </div>
      </ActionForm>
    </article>
  );
}
