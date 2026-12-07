import type { Metadata } from "next";
import Link from "next/link";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { customerStats, ensureSegments, segmentMembers } from "@/lib/admin/customers";
import { date, daysAgo, isoDay, money } from "@/lib/admin/format";
import { audienceOf, releaseScheduled, resultsByCode, type Audience } from "@/lib/admin/marketing";
import { AUTOMATIONS, CALENDAR, CHANNELS, couponSummary, festivalsToPlan, GOALS, type Channel, type CouponLike } from "@/lib/marketing";
import { ActionButton, ActionForm, Select, SubmitButton, Textarea } from "@/components/admin/forms";
import { MarketingIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { BannerEditor } from "@/components/admin/marketing/BannerEditor";
import { CampaignWizard } from "@/components/admin/marketing/CampaignWizard";
import { CouponBuilder } from "@/components/admin/marketing/CouponBuilder";
import { Tabs } from "@/components/admin/Tabs";
import { Badge, ButtonLink, card, EmptyState, StatCard, StatGroup } from "@/components/admin/ui";
import { ELEMENTS } from "@/lib/admin/constants";
import { deleteCampaign, saveAutomation, sendWinner, setSpend, toggleCoupon } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Marketing" };

type SP = Awaited<PageProps<"/admin/marketing">["searchParams"]>;
const TABS = [
  ["campaigns", "Campaigns"],
  ["coupons", "Coupons"],
  ["automations", "Automations"],
  ["banners", "Banners"],
  ["calendar", "Calendar"],
  ["results", "Results"],
] as const;
const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const short = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : `₹${n.toLocaleString("en-IN")}`);

export default async function Marketing({ searchParams }: PageProps<"/admin/marketing">) {
  const admin = await requireAdmin("marketing");
  const sp = await searchParams;
  await releaseScheduled();
  const tab = TABS.find(([id]) => id === sp.tab)?.[0] ?? "campaigns";
  return (
    <>
      <PageHeader title="Marketing" subtitle="Letters to the house's clients, the offers with them, and what each one brought." />
      <PageBody className="flex flex-col gap-6">
        <Tabs current={tab} tabs={TABS.map(([id, label]) => ({ id, label, href: id === "campaigns" ? "/admin/marketing" : `/admin/marketing?tab=${id}` }))} />
        {tab === "campaigns" && <Campaigns sp={sp} adminEmail={admin.email} />}
        {tab === "coupons" && <Coupons sp={sp} />}
        {tab === "automations" && <Automations />}
        {tab === "banners" && <Banners sp={sp} />}
        {tab === "calendar" && <CalendarTab sp={sp} />}
        {tab === "results" && <Results sp={sp} />}
      </PageBody>
    </>
  );
}

// ── Campaigns ───────────────────────────────────────────────────────────────

async function campaignResults() {
  const by = await resultsByCode("campaignCode");
  return (code: string) => ["", "-A", "-B"].reduce((r, s) => {
    const x = by.get(`${code}${s}`);
    return x ? { revenue: r.revenue + x.revenue, orders: r.orders + x.orders } : r;
  }, { revenue: 0, orders: 0 });
}

async function Campaigns({ sp, adminEmail }: { sp: SP; adminEmail: string }) {
  await ensureSegments();
  const editId = str(sp.edit);
  if (editId || sp.new) {
    const [stats, segments, coupons, existing] = await Promise.all([
      customerStats(),
      db.segment.findMany({ orderBy: [{ builtIn: "desc" }, { name: "asc" }] }),
      db.coupon.findMany({ where: { active: true }, orderBy: { createdAt: "desc" } }),
      editId ? db.campaign.findUnique({ where: { id: editId } }) : null,
    ]);
    const segs = await Promise.all(segments.map(async (s) => {
      const m = await segmentMembers(s, stats);
      return { id: s.id, name: s.name, total: m.length, reach: m.filter((c) => c.consent && c.status !== "BLOCKED").length };
    }));
    const everyone = { total: stats.length, reach: stats.filter((c) => c.consent && c.status !== "BLOCKED").length };
    const audience = existing ? readJson<Audience>(existing.audience, {}) : str(sp.segment) ? { segmentId: str(sp.segment) } : { everyone: true };
    const chosen = audience.customerIds?.length ? await audienceOf(audience, stats) : null;
    const cats = await db.category.findMany({ select: { id: true, name: true } });
    const festival = str(sp.festival);
    return (
      <CampaignWizard
        campaign={{
          id: existing?.id,
          name: existing?.name ?? (festival ? `${festival} campaign` : ""),
          goal: existing?.goal ?? (festival ? "FESTIVAL" : "SALES"),
          channel: (existing?.channel as Channel) ?? "WHATSAPP",
          audience,
          couponId: existing?.couponId ?? null,
          message: existing ? readJson(existing.message, {}) : {},
          variantB: existing?.variantB ? readJson(existing.variantB, null) : null,
          testShare: existing?.testShare ?? null,
          scheduledAt: existing?.scheduledAt ? new Date(existing.scheduledAt.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16) : null,
          spend: existing?.spend ?? 0,
        }}
        segments={segs}
        everyone={everyone}
        chosen={chosen ? { total: chosen.all.length, reach: chosen.reach.length } : null}
        coupons={coupons.map((c) => ({ id: c.id, code: c.code, summary: couponSummary({ ...(c as unknown as CouponLike), categoryName: cats.find((x) => x.id === c.categoryId)?.name }) }))}
        adminEmail={adminEmail}
      />
    );
  }

  const [campaigns, result] = await Promise.all([db.campaign.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { sends: true } } } }), campaignResults()]);
  const plan = festivalsToPlan(isoDay(new Date()));
  return (
    <div className="flex flex-col gap-4">
      {plan.map((f) => (
        <p key={f.date} className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-house-gold/40 bg-house-gold/[0.08] px-4 py-3 text-[0.9rem]">
          <span>
            <span className="font-medium">{f.name}</span> is on {date(new Date(`${f.date}T12:00:00+05:30`))}. {f.idea}.
          </span>
          <Link href={`/admin/marketing?tab=campaigns&new=1&festival=${encodeURIComponent(f.name)}`} className="font-medium text-house-gold-deep hover:underline">
            Plan your {f.name} campaign →
          </Link>
        </p>
      ))}
      <div className="flex justify-end">
        <ButtonLink href="/admin/marketing?tab=campaigns&new=1" variant="primary">
          + New campaign
        </ButtonLink>
      </div>
      {campaigns.length === 0 ? (
        <div className={card}>
          <EmptyState icon={<MarketingIcon />} title="No campaigns yet" body="Write to a segment of clients by WhatsApp, email or SMS, with an offer if you like, and see what it brings." action={<ButtonLink href="/admin/marketing?tab=campaigns&new=1" variant="primary">Start one</ButtonLink>} />
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {campaigns.map((c) => {
            const r = result(c.code);
            return (
              <li key={c.id} className={`${card} flex flex-col p-5`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[1rem] font-medium">{c.name}</p>
                    <p className="text-[0.78rem] text-world-muted">
                      {GOALS[c.goal as keyof typeof GOALS] ?? c.goal} · {CHANNELS[c.channel as Channel] ?? c.channel}
                      {c.variantB ? " · A/B test" : ""}
                    </p>
                  </div>
                  {c.status === "SENT" ? <Badge tone="good">Sent</Badge> : c.status === "SCHEDULED" ? <Badge tone="gold">Scheduled</Badge> : <Badge>Draft</Badge>}
                </div>
                <p className="mt-3 text-[0.86rem]">
                  {c.status === "SENT" ? (
                    <>
                      Reached {c.reach} on {date(c.sentAt!)}. {r.orders ? <span className="font-medium">Brought {short(r.revenue)} from {r.orders} {r.orders === 1 ? "order" : "orders"}.</span> : "No orders from it yet."}
                    </>
                  ) : c.status === "SCHEDULED" ? (
                    `Goes out ${c.scheduledAt!.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}.`
                  ) : (
                    "Not sent yet."
                  )}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                  {c.status !== "SENT" && <ButtonLink href={`/admin/marketing?tab=campaigns&edit=${c.id}`} small variant="primary">Continue</ButtonLink>}
                  {c.status === "SENT" && c.variantB && !c.winner && (
                    <ActionButton action={sendWinner} values={{ id: c.id }} confirm={{ title: "Send the better version to the rest?", body: "The version that brought more revenue goes to everyone still waiting.", label: "Send" }}>
                      Send the winner to the rest
                    </ActionButton>
                  )}
                  {c.winner && <span className="text-[0.78rem] text-world-muted">Version {c.winner} won</span>}
                  <span className="text-[0.74rem] text-world-muted">Link code {c.code}</span>
                  <ActionButton action={deleteCampaign} values={{ id: c.id }} variant="ghost" confirm={{ title: `Remove ${c.name}?`, label: "Remove", danger: true }}>
                    Remove
                  </ActionButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ── Coupons ─────────────────────────────────────────────────────────────────

async function Coupons({ sp }: { sp: SP }) {
  const [coupons, categories, products, uses] = await Promise.all([
    db.coupon.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] }),
    db.category.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.product.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true, price: true, costPrice: true, extra: true, category: { select: { name: true } } } }),
    resultsByCode("couponCode"),
  ]);
  const cat = (id: string | null) => categories.find((x) => x.id === id)?.name ?? null;
  const like = (c: (typeof coupons)[number]): CouponLike & { id: string; active: boolean } => ({ ...(c as unknown as CouponLike), id: c.id, active: c.active, categoryName: cat(c.categoryId) });
  const open = str(sp.open);
  const editing = open === "new" ? null : coupons.find((c) => c.id === open);
  const influencers = coupons.filter((c) => c.ownerKind === "INFLUENCER" || c.ownerKind === "AFFILIATE");
  return (
    <div className="flex flex-col gap-6">
      {influencers.length > 0 && (
        <StatGroup className="grid-cols-2 xl:grid-cols-4">
          {influencers.slice(0, 4).map((c) => {
            const r = uses.get(c.code);
            return <StatCard key={c.id} plain label={`${c.owner} · ${c.code}`} value={short(r?.revenue ?? 0)} note={`${r?.orders ?? 0} ${r?.orders === 1 ? "sale" : "sales"} · ${c.ownerKind === "INFLUENCER" ? "influencer" : "affiliate"}`} />;
          })}
        </StatGroup>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className={`${card} self-start overflow-hidden`}>
          <header className="flex min-h-[3.25rem] items-center justify-between border-b border-(--admin-line) px-5">
            <h2 className="text-[0.95rem] font-medium">Coupons</h2>
            <ButtonLink href="/admin/marketing?tab=coupons&open=new" small variant="primary">+ New coupon</ButtonLink>
          </header>
          {coupons.length === 0 ? (
            <p className="px-5 py-10 text-center text-[0.88rem] text-world-muted">No coupons yet.</p>
          ) : (
            <ul>
              {coupons.map((c) => {
                const r = uses.get(c.code);
                const ended = c.endsAt && c.endsAt < daysAgo(0);
                return (
                  <li key={c.id} className={`border-b border-(--admin-line) last:border-0 ${open === c.id ? "bg-house-gold/[0.08]" : ""}`}>
                    <div className="flex items-center gap-3 px-5 py-3">
                      <Link href={`/admin/marketing?tab=coupons&open=${c.id}`} className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="font-medium tracking-[0.06em]">{c.code}</span>
                          {ended ? <Badge>Ended</Badge> : !c.active ? <Badge>Off</Badge> : <Badge tone="good">Live</Badge>}
                          {c.ownerKind && <span className="text-[0.72rem] text-world-muted">{c.owner}</span>}
                        </span>
                        <span className="mt-0.5 block truncate text-[0.78rem] text-world-muted">{couponSummary(like(c))}</span>
                        <span className="text-[0.74rem] text-world-text/80">{r ? `${r.orders} ${r.orders === 1 ? "use" : "uses"} · ${short(r.revenue)} · ${short(r.discount)} given` : "Not used yet"}</span>
                      </Link>
                      <ActionForm action={toggleCoupon}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="on" value={c.active ? "0" : "1"} />
                        <SubmitButton variant="ghost" small>{c.active ? "Turn off" : "Turn on"}</SubmitButton>
                      </ActionForm>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        {open ? (
          <CouponBuilder
            key={open}
            coupon={editing ? { ...like(editing), categoryId: editing.categoryId, owner: editing.owner, ownerKind: editing.ownerKind, note: editing.note } : null}
            others={coupons.map(like)}
            categories={categories}
            products={products.map((p) => ({ id: p.id, name: p.name, price: p.price, cost: p.costPrice, category: p.category?.name ?? null, customizable: readJson<{ customizable?: boolean }>(p.extra, {}).customizable ?? true }))}
          />
        ) : (
          <div className={`${card} self-start`}>
            <EmptyState compact icon={<MarketingIcon />} title="Choose a coupon, or make one" body="% off, ₹ off, or a free add-on like a monogram; for everything, one category, or custom pieces only." />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Automations ─────────────────────────────────────────────────────────────

async function Automations() {
  const [saved, results] = await Promise.all([db.automation.findMany(), resultsByCode("campaignCode")]);
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-[12px] bg-(--admin-canvas)/70 px-4 py-3 text-[0.84rem] leading-relaxed text-world-muted">
        Turned on, each automation sends by itself when its moment comes, through the WhatsApp, email or SMS service connected in Settings. Words in braces fill in for each client: {"{first}"}, {"{piece}"}, {"{link}"}, {"{code}"}, {"{stage}"}.
      </p>
      <ul className="grid gap-4 lg:grid-cols-2">
        {AUTOMATIONS.map((a) => {
          const s = saved.find((x) => x.key === a.key);
          const m = s ? readJson<{ subject?: string; body?: string }>(s.message, {}) : { subject: a.subject, body: a.body };
          const r = results.get(`AUTO-${a.key}`);
          const delay = s?.delayHours ?? a.defaultDelay;
          return (
            <li key={a.key} className={`${card} flex flex-col p-5`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[1rem] font-medium">{a.name}</p>
                  <p className="text-[0.78rem] text-world-muted">{a.goal}</p>
                </div>
                <ActionForm action={saveAutomation}>
                  <input type="hidden" name="key" value={a.key} />
                  <input type="hidden" name="enabled" value={s?.enabled ? "0" : "1"} />
                  <SubmitButton variant={s?.enabled ? "primary" : "outline"} small>{s?.enabled ? "On" : "Off"}</SubmitButton>
                </ActionForm>
              </div>
              {/* When it runs, as a little flow */}
              <ol className="mt-4 flex items-stretch gap-1.5 text-[0.76rem]" aria-label="How it works">
                {[
                  ["When", a.trigger],
                  ["Wait", delay === 0 ? a.wait : `${delay >= 48 ? `${Math.round(delay / 24)} days` : `${delay} hours`} ${a.wait === "after" ? "after" : ""}`.trim()],
                  ["Send", `${CHANNELS[(s?.channel as Channel) ?? "WHATSAPP"]}: ${a.sends}`],
                ].map(([k, v], i) => (
                  <li key={k} className="flex flex-1 items-center gap-1.5">
                    <span className="flex-1 rounded-[10px] border border-(--admin-line) bg-(--admin-canvas)/50 px-2.5 py-2">
                      <span className="block text-[0.66rem] font-medium uppercase tracking-[0.08em] text-house-gold-deep">{k}</span>
                      <span className="block leading-snug">{v}</span>
                    </span>
                    {i < 2 && <span aria-hidden className="text-world-muted">→</span>}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[0.78rem] text-world-muted">{r ? `Brought ${short(r.revenue)} from ${r.orders} ${r.orders === 1 ? "order" : "orders"}.` : s?.enabled ? "Waiting for its first sale." : "Off."}</p>
              <details className="mt-3">
                <summary className="cursor-pointer text-[0.82rem] font-medium text-house-gold-deep">Edit the message</summary>
                <ActionForm action={saveAutomation} className="mt-3 flex flex-col gap-3">
                  <input type="hidden" name="key" value={a.key} />
                  <div className="grid grid-cols-2 gap-3">
                    <Select label="Send by" name="channel" defaultValue={s?.channel ?? "WHATSAPP"} options={Object.entries(CHANNELS)} />
                    <Select label="Wait" name="delayHours" defaultValue={String(delay)} options={[["0", "Straight away"], ["1", "1 hour"], ["6", "6 hours"], ["24", "1 day"], ["72", "3 days"], ["168", "7 days"], ["720", "30 days"], ["2160", "90 days"]]} />
                  </div>
                  <input name="subject" defaultValue={m.subject ?? ""} placeholder="Subject (email)" aria-label="Subject" className="min-h-10 rounded-[10px] border border-world-text/[0.14] bg-house-white px-3.5 text-[0.9rem] outline-none focus:border-house-gold-deep" />
                  <Textarea label="Message" name="body" rows={3} defaultValue={m.body ?? ""} />
                  <div>
                    <SubmitButton variant="outline" small>Save</SubmitButton>
                  </div>
                </ActionForm>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Banners ─────────────────────────────────────────────────────────────────

async function Banners({ sp }: { sp: SP }) {
  const banners = await db.banner.findMany({ orderBy: [{ placement: "asc" }, { sortOrder: "asc" }, { createdAt: "desc" }] });
  const now = daysAgo(0).getTime();
  const state = (b: (typeof banners)[number]) => (!b.active ? "Off" : b.startsAt && b.startsAt.getTime() > now ? "Scheduled" : b.endsAt && b.endsAt.getTime() < now ? "Ended" : "Live");
  const open = str(sp.open);
  const b = open && open !== "new" ? banners.find((x) => x.id === open) : null;
  const d = (x: Date | null) => (x ? isoDay(x) : "");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <p className="text-[0.86rem] text-world-muted">Banners appear on the home page or a collection&rsquo;s page between their dates.</p>
        <ButtonLink href="/admin/marketing?tab=banners&open=new" variant="primary">+ New banner</ButtonLink>
      </div>
      {banners.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {banners.map((x) => (
            <li key={x.id}>
              <Link href={`/admin/marketing?tab=banners&open=${x.id}`} className={`${card} group block overflow-hidden ${open === x.id ? "ring-2 ring-house-gold-deep" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a banner */}
                <img src={x.image} alt="" className="aspect-[16/7] w-full object-cover" />
                <span className="flex items-center justify-between gap-2 p-3">
                  <span className="min-w-0">
                    <span className="block truncate text-[0.9rem] font-medium">{x.title}</span>
                    <span className="block text-[0.74rem] text-world-muted">{x.placement === "HOME" ? "Home page" : `Collection: ${x.target ?? "—"}`} · {x.startsAt ? date(x.startsAt) : "now"} – {x.endsAt ? date(x.endsAt) : "no end"}</span>
                  </span>
                  <Badge tone={state(x) === "Live" ? "good" : state(x) === "Scheduled" ? "gold" : "neutral"}>{state(x)}</Badge>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <BannerEditor
          key={open}
          banner={{ id: b?.id, title: b?.title ?? "", subtitle: b?.subtitle ?? "", image: b?.image ?? "", mobileImage: b?.mobileImage ?? "", link: b?.link ?? "", linkLabel: b?.linkLabel ?? "", placement: (b?.placement as "HOME" | "CATEGORY") ?? "HOME", target: b?.target ?? "", startsAt: d(b?.startsAt ?? null), endsAt: d(b?.endsAt ?? null), active: b?.active ?? true }}
          targets={Object.entries(ELEMENTS).map(([value, v]) => ({ value, label: typeof v === "string" ? v : (v as { label?: string }).label ?? value }))}
        />
      )}
      {banners.length === 0 && !open && (
        <div className={card}>
          <EmptyState icon={<MarketingIcon />} title="No banners yet" body="Announce a collection, a festival edit or private appointments, for as long as you choose." />
        </div>
      )}
    </div>
  );
}

// ── Calendar ────────────────────────────────────────────────────────────────

async function CalendarTab({ sp }: { sp: SP }) {
  const today = isoDay(new Date());
  const month = /^\d{4}-\d{2}$/.test(str(sp.month) ?? "") ? str(sp.month)! : today.slice(0, 7);
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };
  const start = new Date(`${month}-01T00:00:00+05:30`);
  const end = new Date(Date.UTC(y, m, 1));
  const [campaigns, banners] = await Promise.all([
    db.campaign.findMany({ where: { OR: [{ scheduledAt: { gte: start, lt: end } }, { sentAt: { gte: start, lt: end } }] }, select: { id: true, name: true, scheduledAt: true, sentAt: true, status: true } }),
    db.banner.findMany({ where: { active: true, OR: [{ startsAt: null }, { startsAt: { lt: end } }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: start } }] }] }, select: { id: true, title: true, startsAt: true, endsAt: true } }),
  ]);
  const dayOf = (d: Date) => isoDay(d);
  const items = (iso: string) => [
    ...CALENDAR.filter((x) => x.date === iso).map((x) => ({ text: x.name, tone: "festival" as const, href: `/admin/marketing?tab=campaigns&new=1&festival=${encodeURIComponent(x.name)}` })),
    ...campaigns.filter((c) => dayOf((c.sentAt ?? c.scheduledAt)!) === iso).map((c) => ({ text: c.name, tone: "campaign" as const, href: `/admin/marketing?tab=campaigns${c.status === "SENT" ? "" : `&edit=${c.id}`}` })),
    ...banners.filter((b) => (b.startsAt ? dayOf(b.startsAt) : `${month}-01`) === iso).map((b) => ({ text: `Banner: ${b.title}`, tone: "banner" as const, href: `/admin/marketing?tab=banners&open=${b.id}` })),
  ];
  const seasons = CALENDAR.filter((x) => x.end && x.date <= `${month}-31` && x.end >= `${month}-01`);
  const plan = festivalsToPlan(today);
  const DOT = { festival: "bg-house-gold", campaign: "bg-house-ink", banner: "bg-house-moss" };

  return (
    <div className="flex flex-col gap-4">
      {plan.map((f) => (
        <p key={f.date} className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-house-gold/40 bg-house-gold/[0.08] px-4 py-3 text-[0.9rem]">
          <span>
            <span className="font-medium">{f.name}</span> is in {Math.round((Date.parse(`${f.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)} days.
          </span>
          <Link href={`/admin/marketing?tab=campaigns&new=1&festival=${encodeURIComponent(f.name)}`} className="font-medium text-house-gold-deep hover:underline">
            Plan your {f.name} campaign →
          </Link>
        </p>
      ))}
      <section className={card}>
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-(--admin-line) px-5">
          <h2 className="font-display text-[1.5rem] font-light">{first.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
          <div className="flex items-center gap-1">
            <ButtonLink href={`/admin/marketing?tab=calendar&month=${shift(-1)}`} small variant="ghost">‹ Previous</ButtonLink>
            <ButtonLink href="/admin/marketing?tab=calendar" small variant="ghost">Today</ButtonLink>
            <ButtonLink href={`/admin/marketing?tab=calendar&month=${shift(1)}`} small variant="ghost">Next ›</ButtonLink>
          </div>
        </header>
        {seasons.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-(--admin-line) px-5 py-2.5">
            {seasons.map((s) => (
              <span key={s.date + s.name} className={`rounded-md px-2 py-1 text-[0.76rem] font-medium ${s.kind === "sale" ? "bg-house-oxblood/[0.07] text-house-oxblood" : "bg-house-gold/12 text-house-gold-deep"}`}>
                {s.name} · {date(new Date(`${s.date}T12:00:00+05:30`))} – {date(new Date(`${s.end}T12:00:00+05:30`))} · {s.idea}
              </span>
            ))}
          </div>
        )}
        <div className="grid grid-cols-7 border-b border-(--admin-line) text-center text-[0.72rem] font-medium text-world-muted">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="py-2">{d}</span>)}
        </div>
        <ol className="grid grid-cols-7">
          {Array.from({ length: lead }, (_, i) => <li key={`l${i}`} className="min-h-28 border-b border-r border-(--admin-line) bg-(--admin-canvas)/30" />)}
          {Array.from({ length: days }, (_, i) => {
            const iso = `${month}-${String(i + 1).padStart(2, "0")}`;
            const list = items(iso);
            return (
              <li key={iso} className={`min-h-28 border-b border-r border-(--admin-line) p-1.5 ${iso === today ? "bg-house-gold/[0.06]" : ""}`}>
                <span className={`flex size-6 items-center justify-center rounded-full text-[0.76rem] tabular-nums ${iso === today ? "bg-house-ink text-house-ivory" : "text-world-muted"}`}>{i + 1}</span>
                <ul className="mt-1 flex flex-col gap-0.5">
                  {list.slice(0, 3).map((x, k) => (
                    <li key={k}>
                      <Link href={x.href} className="flex items-center gap-1 rounded px-1 text-[0.7rem] leading-snug hover:bg-world-text/[0.05]">
                        <span className={`size-1.5 shrink-0 rounded-full ${DOT[x.tone]}`} />
                        <span className="truncate">{x.text}</span>
                      </Link>
                    </li>
                  ))}
                  {list.length > 3 && <li className="px-1 text-[0.66rem] text-world-muted">+{list.length - 3} more</li>}
                </ul>
              </li>
            );
          })}
        </ol>
        <p className="flex flex-wrap gap-4 px-5 py-3 text-[0.74rem] text-world-muted">
          <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-house-gold" />Festival</span>
          <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-house-ink" />Campaign</span>
          <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-house-moss" />Banner starts</span>
          <span className="ml-auto">Lunar festivals can move by a day: confirm close to the time.</span>
        </p>
      </section>
    </div>
  );
}

// ── Results ─────────────────────────────────────────────────────────────────

async function Results({ sp }: { sp: SP }) {
  const [campaigns, coupons, saved, campaignRes, couponRes] = await Promise.all([
    db.campaign.findMany({ where: { status: "SENT" }, orderBy: { sentAt: "desc" } }),
    db.coupon.findMany({ orderBy: { createdAt: "desc" } }),
    db.automation.findMany(),
    resultsByCode("campaignCode"),
    resultsByCode("couponCode"),
  ]);
  const camp = (code: string) => ["", "-A", "-B"].reduce((r, s) => {
    const x = campaignRes.get(`${code}${s}`);
    return x ? { revenue: r.revenue + x.revenue, orders: r.orders + x.orders } : r;
  }, { revenue: 0, orders: 0 });
  const rows = [
    ...campaigns.map((c) => ({ id: c.id, kind: "Campaign", name: c.name, ...camp(c.code), spend: c.spend, reach: c.reach })),
    ...coupons.map((c) => ({ id: c.id, kind: c.ownerKind === "INFLUENCER" ? "Influencer code" : c.ownerKind === "AFFILIATE" ? "Affiliate code" : "Coupon", name: c.code, revenue: couponRes.get(c.code)?.revenue ?? 0, orders: couponRes.get(c.code)?.orders ?? 0, spend: couponRes.get(c.code)?.discount ?? 0, reach: null as number | null })),
    ...AUTOMATIONS.filter((a) => saved.some((s) => s.key === a.key)).map((a) => ({ id: a.key, kind: "Automation", name: a.name, revenue: campaignRes.get(`AUTO-${a.key}`)?.revenue ?? 0, orders: campaignRes.get(`AUTO-${a.key}`)?.orders ?? 0, spend: 0, reach: null as number | null })),
  ];
  const total = rows.reduce((n, r) => n + r.revenue, 0);
  const spent = rows.reduce((n, r) => n + r.spend, 0);
  const a = rows.find((r) => r.id === str(sp.a));
  const b = rows.find((r) => r.id === str(sp.b));
  const best = [...rows].sort((x, y) => y.revenue - x.revenue)[0];

  return (
    <div className="flex flex-col gap-6">
      <StatGroup className="grid-cols-2 xl:grid-cols-4">
        <StatCard plain label="Revenue from marketing" value={short(total)} note={`${rows.reduce((n, r) => n + r.orders, 0)} orders`} tone={total ? "gold" : undefined} />
        <StatCard plain label="Spent" value={short(spent)} note="Sending costs and discounts given" />
        <StatCard plain label="Return on spend" value={spent ? `${(total / spent).toFixed(1)}×` : "—"} note={spent ? `₹${Math.round(total / spent)} for each ₹1` : "Record what campaigns cost to see it"} />
        <StatCard plain label="Best" value={best && best.revenue ? best.name : "—"} note={best && best.revenue ? short(best.revenue) : "Nothing has sold yet"} />
      </StatGroup>

      <section className={card}>
        <header className="flex min-h-[3.25rem] items-center justify-between border-b border-(--admin-line) px-5">
          <h2 className="text-[0.95rem] font-medium">Each campaign, coupon and automation</h2>
          <ButtonLink href="/admin/export/marketing" external small>Export report</ButtonLink>
        </header>
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-[0.88rem] text-world-muted">Nothing sent yet. Results appear as orders arrive carrying a campaign&rsquo;s link or a coupon&rsquo;s code.</p>
        ) : (
          <ul>
            {rows.map((r) => (
              <li key={r.kind + r.id} className="flex flex-wrap items-center gap-3 border-b border-(--admin-line) px-5 py-3 last:border-0">
                <span className="w-28 shrink-0 text-[0.74rem] text-world-muted">{r.kind}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9rem] font-medium">{r.name}</span>
                  <span className="block text-[0.82rem] text-world-muted">
                    {r.orders ? `Brought ${short(r.revenue)} from ${r.orders} ${r.orders === 1 ? "order" : "orders"}.` : "No orders yet."} {r.spend ? `${r.kind === "Campaign" ? "You spent" : "Discounts given:"} ${short(r.spend)}.` : ""}
                    {r.reach !== null ? ` Reached ${r.reach}.` : ""}
                  </span>
                </span>
                {r.spend > 0 && r.revenue > 0 && <span className="text-[0.84rem] font-medium tabular-nums text-house-moss">{(r.revenue / r.spend).toFixed(1)}×</span>}
                {r.kind === "Campaign" && (
                  <ActionForm action={setSpend} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={r.id} />
                    <input name="spend" defaultValue={r.spend || ""} placeholder="Spend ₹" aria-label={`What ${r.name} cost`} className="min-h-8 w-24 rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-[0.8rem] outline-none" />
                    <SubmitButton variant="ghost" small>Save</SubmitButton>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {rows.length > 1 && (
        <section className={`${card} p-5`}>
          <h2 className="text-[0.95rem] font-medium">Compare side by side</h2>
          <form className="mt-3 flex flex-wrap items-end gap-2" action="/admin/marketing">
            <input type="hidden" name="tab" value="results" />
            {(["a", "b"] as const).map((k) => (
              <select key={k} name={k} defaultValue={str(sp[k]) ?? ""} aria-label={k === "a" ? "First" : "Second"} className="min-h-10 rounded-[10px] border border-world-text/[0.14] bg-house-white px-3 pr-8 text-[0.86rem]">
                <option value="">Choose…</option>
                {rows.map((r) => <option key={r.kind + r.id} value={r.id}>{r.kind}: {r.name}</option>)}
              </select>
            ))}
            <button type="submit" className="min-h-10 rounded-[10px] bg-house-ink px-4 text-[0.84rem] font-medium text-house-ivory">Compare</button>
          </form>
          {a && b && (
            <table className="mt-4 w-full max-w-2xl text-[0.9rem]">
              <thead className="text-[0.78rem] text-world-muted">
                <tr><th className="py-2 text-left font-medium" /><th className="py-2 text-right font-medium">{a.name}</th><th className="py-2 text-right font-medium">{b.name}</th></tr>
              </thead>
              <tbody>
                {[
                  ["Revenue", money(a.revenue), money(b.revenue), a.revenue - b.revenue],
                  ["Orders", a.orders, b.orders, a.orders - b.orders],
                  ["Spent", money(a.spend), money(b.spend), b.spend - a.spend],
                  ["Return on spend", a.spend ? `${(a.revenue / a.spend).toFixed(1)}×` : "—", b.spend ? `${(b.revenue / b.spend).toFixed(1)}×` : "—", (a.spend ? a.revenue / a.spend : 0) - (b.spend ? b.revenue / b.spend : 0)],
                  ["Revenue an order", a.orders ? money(Math.round(a.revenue / a.orders)) : "—", b.orders ? money(Math.round(b.revenue / b.orders)) : "—", (a.orders ? a.revenue / a.orders : 0) - (b.orders ? b.revenue / b.orders : 0)],
                ].map(([k, x, y, diff]) => (
                  <tr key={String(k)} className="border-t border-(--admin-line)">
                    <th scope="row" className="py-2 text-left font-normal text-world-muted">{k}</th>
                    <td className={`py-2 text-right tabular-nums ${Number(diff) > 0 ? "font-semibold" : ""}`}>{x}</td>
                    <td className={`py-2 text-right tabular-nums ${Number(diff) < 0 ? "font-semibold" : ""}`}>{y}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
