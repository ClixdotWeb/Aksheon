import type { Metadata } from "next";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CUSTOM_STAGES } from "@/lib/admin/constants";
import { ensureLibrary, loadLibrary, loadRules, minMargin } from "@/lib/admin/customization";
import Link from "next/link";
import { daysAgo, isoDay } from "@/lib/admin/format";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { Tabs } from "@/components/admin/Tabs";
import { OptionsStudio } from "@/components/admin/customization/OptionsStudio";
import { RulesStudio } from "@/components/admin/customization/RulesStudio";
import { Board, type BoardCard } from "@/components/admin/customization/Board";
import { Early, Fittings, Pieces, type SP } from "./orders-lists";
import { PieceDrawer } from "./piece-drawer";
import { Production } from "./production";
import { Insights } from "./insights";

export const instant = false;
export const metadata: Metadata = { title: "Customization" };

const TABS = [
  ["orders", "Custom orders"],
  ["options", "Options library"],
  ["rules", "Rules"],
  ["production", "Production"],
  ["insights", "Insights"],
] as const;
type Tab = (typeof TABS)[number][0];
const LIVE = { order: { status: { notIn: ["CANCELLED", "REFUNDED"] } } };

/**
 * Customization: the atelier's own section. Custom orders (the board, the list, fittings, early
 * requests), the Options library and its templates, Rules, Production (tailors and materials), Insights.
 */
export default async function Customization({ searchParams }: PageProps<"/admin/custom">) {
  await requireAdmin("custom");
  const sp = await searchParams;
  const tab: Tab = TABS.find(([id]) => id === sp.tab)?.[0] ?? "orders";
  const [waiting, lowMaterials] = await Promise.all([db.orderItem.count({ where: { stage: "RECEIVED", ...LIVE } }), lowStockMaterials()]);

  return (
    <>
      <PageHeader title="Customization" subtitle="Pieces made to each client: the work in the atelier, the options and rules the shop offers, the people and materials behind them." />
      <PageBody className="flex flex-col gap-6">
        <Tabs
          current={tab}
          tabs={TABS.map(([id, label]) => ({ id, label, href: id === "orders" ? "/admin/custom" : `/admin/custom?tab=${id}`, count: id === "orders" ? waiting : id === "production" ? lowMaterials : undefined }))}
        />
        {tab === "orders" && <Orders sp={sp} />}
        {tab === "options" && <Options />}
        {tab === "rules" && <Rules />}
        {tab === "production" && <Production />}
        {tab === "insights" && <Insights />}
      </PageBody>
    </>
  );
}

const lowStockMaterials = async () => (await db.rawMaterial.findMany({ select: { stock: true, lowAt: true } })).filter((m) => m.lowAt > 0 && m.stock <= m.lowAt).length;

// ── Custom orders ───────────────────────────────────────────────────────────

const VIEWS = [
  ["board", "Board"],
  ["list", "List"],
  ["fittings", "Fittings"],
  ["early", "Early requests"],
] as const;

async function Orders({ sp }: { sp: SP }) {
  const view = VIEWS.find(([id]) => id === sp.view)?.[0] ?? "board";
  const today = isoDay(new Date());
  const itemId = typeof sp.item === "string" ? sp.item : null;
  const closeHref = `/admin/custom${view === "board" ? "" : `?view=${view}`}`;
  const viewNav = <ViewNav view={view} />;
  return (
    <div className="flex flex-col gap-4">
      {view !== "board" && viewNav}
      {view === "board" && <BoardView today={today} nav={viewNav} />}
      {view === "list" && <Pieces sp={sp} />}
      {view === "fittings" && <Fittings sp={sp} today={today} />}
      {view === "early" && <Early sp={sp} />}
      {itemId && <PieceDrawer id={itemId} closeHref={closeHref} />}
    </div>
  );
}

function ViewNav({ view }: { view: string }) {
  return (
      <nav aria-label="View" className="flex w-fit gap-0.5 rounded-[10px] border border-(--admin-line) bg-house-white p-0.5 shadow-[0_1px_2px_rgba(22,18,14,0.05)]">
        {VIEWS.map(([id, label]) => (
          <Link key={id} href={id === "board" ? "/admin/custom" : `/admin/custom?view=${id}`} aria-current={view === id ? "page" : undefined} className={`flex min-h-8 items-center rounded-lg px-3 text-[0.82rem] font-medium transition-colors ${view === id ? "bg-house-ink text-house-ivory" : "text-world-muted hover:text-world-text"}`}>
            {label}
          </Link>
        ))}
      </nav>
  );
}

async function BoardView({ today, nav }: { today: string; nav: React.ReactNode }) {
  const since = daysAgo(14);
  const [items, tailors] = await Promise.all([
    db.orderItem.findMany({
      where: { stage: { not: null }, ...LIVE, OR: [{ stage: { not: "SHIPPED" } }, { stageAt: { gte: since } }] },
      orderBy: [{ dueDate: "asc" }, { order: { createdAt: "asc" } }],
      include: { order: { select: { number: true, name: true, paymentStatus: true } }, tailor: { select: { name: true } }, alterations: { where: { status: { not: "DONE" } }, select: { id: true } } },
    }),
    db.tailor.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const cards: BoardCard[] = items.map((it) => ({
    id: it.id,
    orderNo: `#${it.order.number}`,
    customer: it.order.name,
    name: it.name,
    image: it.image,
    stage: it.stage!,
    tailor: it.tailor?.name ?? null,
    tailorId: it.tailorId,
    due: it.dueDate ? isoDay(it.dueDate) : null,
    kind: it.custom ? "Made to measure" : "Customised",
    approved: Boolean(it.approvedAt),
    paid: it.order.paymentStatus === "PAID",
    alterations: it.alterations.length,
  }));
  return <Board nav={nav} cards={cards} stages={Object.entries(CUSTOM_STAGES).map(([id, s]) => ({ id, label: s.label }))} tailors={tailors} today={today} />;
}

// ── Options library and rules ───────────────────────────────────────────────

async function Options() {
  await ensureLibrary();
  const [options, products, materials, templates, floor] = await Promise.all([
    loadLibrary(),
    db.product.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, price: true, costPrice: true, images: true, category: { select: { name: true } } } }),
    db.rawMaterial.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }], select: { id: true, name: true, unit: true, stock: true, lowAt: true } }),
    db.customTemplate.findMany({ orderBy: { sortOrder: "asc" } }),
    minMargin(),
  ]);
  return (
    <OptionsStudio
      options={options}
      products={products.map((p) => ({ id: p.id, name: p.name, price: p.price, cost: p.costPrice, image: readJson<{ src: string }[]>(p.images, [])[0]?.src ?? null, category: p.category?.name ?? null }))}
      materials={materials}
      templates={templates.map((t) => ({ id: t.id, name: t.name, description: t.description, optionIds: readJson<string[]>(t.optionIds, []) }))}
      minMargin={floor}
    />
  );
}

async function Rules() {
  await ensureLibrary();
  const [options, rules] = await Promise.all([loadLibrary(), loadRules()]);
  return <RulesStudio options={options} rules={rules} />;
}
