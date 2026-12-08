import { db } from "@/lib/db";
import { readOptions } from "@/lib/admin/custom";
import Link from "next/link";
import { daysAgo, money } from "@/lib/admin/format";
import { TYPE_LABEL, type OptionTypeId } from "@/lib/customize";
import { BarList } from "@/components/admin/charts";
import { Card, StatCard, StatGroup } from "@/components/admin/ui";

const PAID = { paymentStatus: { in: ["PAID", "PARTIALLY_REFUNDED"] } };
const STEPS = [
  ["VIEW", "Saw a customisable piece"],
  ["CUSTOMISE", "Started customising"],
  ["MEASURE", "Opened measurements"],
  ["BAG", "Added to bag"],
  ["CHECKOUT", "Reached checkout"],
  ["ORDER", "Ordered"],
] as const;
const ADVICE: Record<string, string> = {
  CUSTOMISE: "Most visitors look but never start. Show “Make it yours” higher on the page, or begin with one ready combination they can change.",
  MEASURE: "Many leave at the Measurements step. Ask for fewer measures, or make “Book a fitting instead” the first choice.",
  BAG: "They customise but do not add to the bag. Show the total with their choices beside the button, and say when it will be ready.",
  CHECKOUT: "Custom pieces wait in bags. A gentle reminder (Marketing → Automations → Abandoned design) brings many back.",
  ORDER: "They reach checkout and stop. Offer UPI first, and say clearly that nothing is charged until the atelier confirms.",
};

/** What clients choose, what nobody chooses, what custom work earns, and where the customizer loses people. */
export async function Insights() {
  const since90 = daysAgo(90);
  const since30 = daysAgo(30);
  const since60 = daysAgo(60);
  const [items, library, events, sizeReturns, tryOnJobs] = await Promise.all([
    db.orderItem.findMany({ where: { order: { ...PAID, createdAt: { gte: since90 } } }, select: { price: true, qty: true, stage: true, options: true, custom: true } }),
    db.customOption.findMany({ select: { id: true, type: true, name: true, available: true, productIds: true } }),
    db.customizerEvent.groupBy({ by: ["step"], where: { createdAt: { gte: since30 } }, _count: { session: true } }),
    db.returnRequest.findMany({ where: { createdAt: { gte: since60 } }, select: { reason: true, createdAt: true } }),
    db.tryOnJob.findMany({ where: { createdAt: { gte: since30 } }, select: { status: true, charged: true, retried: true, preset: true } }),
  ]);

  // Custom against ready-made
  const custom = items.filter((i) => i.stage);
  const sum = (list: typeof items) => list.reduce((n, i) => n + i.price * i.qty, 0);
  const customRev = sum(custom);
  const readyRev = sum(items.filter((i) => !i.stage));
  const share = customRev + readyRev ? customRev / (customRev + readyRev) : 0;

  // Combinations and use
  const combos = new Map<string, number>();
  const used = new Map<string, number>();
  for (const it of custom) {
    const chosen = readOptions(it.options).filter((o) => o.value && o.value !== "Add");
    const adds = readOptions(it.options).filter((o) => o.value === "Add").map((o) => o.name);
    const words = [...chosen.map((o) => o.value), ...adds];
    for (const w of words) used.set(w, (used.get(w) ?? 0) + it.qty);
    if (words.length >= 2) {
      const key = words.join(" + ");
      combos.set(key, (combos.get(key) ?? 0) + it.qty);
    }
  }
  const topCombos = [...combos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const offered = library.filter((o) => o.available && o.productIds !== "[]");
  const unused = offered.filter((o) => !used.has(o.name));

  // The funnel
  const n = (step: string) => events.find((e) => e.step === step)?._count.session ?? 0;
  const steps = STEPS.map(([id, label]) => ({ id, label, n: n(id) }));
  const top = steps[0].n;
  let worst: { id: string; label: string; lost: number } | null = null;
  for (let i = 1; i < steps.length; i++) {
    const before = steps[i - 1].n;
    if (steps[i].id === "MEASURE") continue; // only for made to measure: not everyone passes it
    const prev = steps[i - 1].id === "MEASURE" ? steps[i - 2].n : before;
    const lost = prev ? 1 - steps[i].n / prev : 0;
    if (prev >= 5 && (!worst || lost > worst.lost)) worst = { id: steps[i].id, label: steps[i].label, lost };
  }
  const measureLost = steps[2].n ? 1 - steps[3].n / steps[2].n : 0;
  if (steps[2].n >= 5 && measureLost > (worst?.lost ?? 0)) worst = { id: "MEASURE", label: "Measurements", lost: measureLost };

  return (
    <div className="flex flex-col gap-6">
      <StatGroup className="grid-cols-2 xl:grid-cols-4">
        <StatCard plain label="Custom revenue, 90 days" value={money(customRev)} note={`${custom.reduce((k, i) => k + i.qty, 0)} pieces`} />
        <StatCard plain label="Ready-made revenue" value={money(readyRev)} note="The same 90 days" />
        <StatCard plain label="Custom share" value={`${Math.round(share * 100)}%`} note="Of all paid revenue" tone={share >= 0.3 ? "gold" : undefined} />
        <StatCard plain label="Options never chosen" value={unused.length} note={`Of ${offered.length} offered`} tone={unused.length ? "bad" : undefined} />
      </StatGroup>

      <Card title="The customizer, step by step" action={<span className="text-[0.78rem] text-world-muted">Last 30 days · visits</span>}>
        {top < 10 ? (
          <p className="text-[0.88rem] leading-relaxed text-world-muted">
            Counting began with this version of the shop: {top} {top === 1 ? "visit has" : "visits have"} reached a customisable piece so far. The funnel fills in as visitors arrive; each step is counted once per visit, never per person.
          </p>
        ) : null}
        <ol className={`flex flex-col gap-2.5 ${top < 10 ? "mt-4 opacity-80" : ""}`}>
          {steps.map((s, i) => {
            const pct = top ? s.n / top : 0;
            const prev = i ? steps[i - 1].n : 0;
            const drop = i && prev ? 1 - s.n / prev : 0;
            return (
              <li key={s.id} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_5.5rem] items-center gap-3 text-[0.86rem]">
                <span className={worst?.id === s.id ? "font-medium text-house-oxblood" : ""}>{s.label}</span>
                <span className="h-7 rounded-md bg-world-text/[0.05]">
                  {s.n > 0 && <span className={`flex h-7 items-center rounded-md px-2 text-[0.74rem] font-medium tabular-nums text-house-ivory ${worst?.id === s.id ? "bg-house-oxblood" : "bg-gradient-to-r from-house-gold-deep to-house-gold"}`} style={{ width: `${Math.max(s.n ? 6 : 0, pct * 100)}%` }}>
                    {s.n}
                  </span>}
                </span>
                <span className="text-right text-[0.78rem] tabular-nums text-world-muted">{i && prev ? `−${Math.round(drop * 100)}%` : ""}</span>
              </li>
            );
          })}
        </ol>
        {worst && worst.lost > 0.25 && (
          <div className="mt-5 rounded-[12px] border border-house-oxblood/20 bg-house-oxblood/[0.04] p-4">
            <p className="text-[0.9rem] font-medium text-house-oxblood">
              {Math.round(worst.lost * 100)}% leave at the {worst.label.toLowerCase()} step.
            </p>
            <p className="mt-1 text-[0.86rem] leading-relaxed">{ADVICE[worst.id]}</p>
          </div>
        )}
      </Card>

      <SizeFinderCard opened={n("SIZE_OPENED")} completed={n("SIZE_COMPLETED")} added={n("SIZE_ADDED")} returns={sizeReturns} since30={since30} />
      <TryOnCard opened={n("TRYON_OPENED")} generated={n("TRYON_GENERATED")} added={n("TRYON_ADDED")} jobs={tryOnJobs} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Favourite combinations" action={<span className="text-[0.78rem] text-world-muted">Last 90 days</span>}>
          <BarList data={topCombos.map(([label, value]) => ({ label, value }))} format="count" empty="No customised pieces with two or more choices yet." />
        </Card>
        <Card title="Offered, never chosen" action={<Link href="/admin/custom?tab=options" className="text-[0.8rem] font-medium text-house-gold-deep hover:underline">Options library</Link>}>
          {unused.length === 0 ? (
            <p className="text-[0.88rem] text-world-muted">Every option offered has been chosen at least once.</p>
          ) : (
            <>
              <ul className="flex flex-wrap gap-1.5">
                {unused.map((o) => (
                  <li key={o.id} className="rounded-lg border border-(--admin-line) bg-house-white px-2.5 py-1 text-[0.8rem]">
                    {o.name} <span className="text-world-muted">· {TYPE_LABEL[o.type as OptionTypeId] ?? o.type}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[0.8rem] text-world-muted">Not chosen in 90 days. Show them with a swatch, offer them on more pieces, or switch them off to keep the choice simple.</p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

/** The size finder: how often it is opened and finished, how often its size goes to the bag, and returns for size or fit, this month against last. */
function SizeFinderCard({ opened, completed, added, returns, since30 }: { opened: number; completed: number; added: number; returns: { reason: string; createdAt: Date }[]; since30: Date }) {
  const forSize = returns.filter((r) => /size|fit|small|large|tight|loose|big/i.test(r.reason));
  const now = forSize.filter((r) => r.createdAt >= since30).length;
  const before = forSize.length - now;
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
  return (
    <Card title="Size finder" action={<span className="text-[0.78rem] text-world-muted">Last 30 days · visits</span>}>
      <StatGroup className="grid-cols-2 xl:grid-cols-4">
        <StatCard plain label="Opened" value={opened} note="Find my ideal size" />
        <StatCard plain label="Completed" value={completed} note={`${pct(completed, opened)} of those opened`} />
        <StatCard plain label="Its size added to the bag" value={added} note={`${pct(added, completed)} of those completed`} tone={added ? "gold" : undefined} />
        <StatCard plain label="Returns for size or fit" value={now} note={before || now ? `${before} in the 30 days before` : "None in 60 days"} tone={now > before ? "bad" : undefined} />
      </StatGroup>
      <p className="mt-4 text-[0.82rem] leading-relaxed text-world-muted">Each step is counted once per visit, never per person. Returns for size or fit are those whose reason speaks of size or fit: watch them against the finder’s use as it grows.</p>
    </Card>
  );
}

/** The virtual try-on: opened, pictures made, the piece added from one; and what the pictures cost (each one the try-on service made). */
function TryOnCard({ opened, generated, added, jobs }: { opened: number; generated: number; added: number; jobs: { status: string; charged: boolean; retried: boolean; preset: boolean }[] }) {
  const made = jobs.filter((j) => j.status === "DONE" && j.charged);
  const paid = made.length + made.filter((j) => j.retried).length;
  const free = jobs.filter((j) => j.status === "DONE" && !j.charged).length;
  const failed = jobs.filter((j) => j.status === "FAILED").length;
  const own = made.filter((j) => !j.preset).length;
  return (
    <Card title="Virtual try-on" action={<span className="text-[0.78rem] text-world-muted">Last 30 days</span>}>
      <StatGroup className="grid-cols-2 xl:grid-cols-4">
        <StatCard plain label="Opened" value={opened} note="Visits that opened Try it on" />
        <StatCard plain label="Pictures made" value={generated} note={`${own} on shoppers’ own photographs`} />
        <StatCard plain label="Added to the bag from one" value={added} note={generated ? `${Math.round((added / generated) * 100)}% of those made` : "–"} tone={added ? "gold" : undefined} />
        <StatCard plain label="Pictures paid for" value={paid} note={`${free} shown again free · ${failed} failed (not charged)`} />
      </StatGroup>
    </Card>
  );
}
