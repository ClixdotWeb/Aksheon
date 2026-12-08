import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CONTENT_KINDS, CONTENT_STATUS, type ContentKind } from "@/lib/admin/constants";
import { date, dateTime } from "@/lib/admin/format";
import { ContentsIcon, PlusIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { SortableList } from "@/components/admin/SortableList";
import { Tabs } from "@/components/admin/Tabs";
import { ButtonLink, Card, EmptyState, StatusBadge, Thumb } from "@/components/admin/ui";
import { loadHero } from "@/lib/commerce/house";
import { loadTryOnModels } from "@/lib/tryon/models";
import { reorderContent } from "./actions";

export const instant = false;
export const metadata: Metadata = { title: "Contents" };

const ORDERED: ContentKind[] = ["BANNER", "SECTION", "FOOTER_LINK", "LOOKBOOK"];
const ABOUT: Record<ContentKind, string> = {
  BANNER: "The large images at the top of the home page, in order.",
  SECTION: "Editorial blocks on the home page: a title, a line and a link.",
  ANNOUNCEMENT: "One short line above the navigation, on every page, while published.",
  PAGE: "About, questions and the policies (privacy, terms, shipping and returns).",
  POST: "Stories for the Journal.",
  FOOTER_LINK: "The links in the footer's columns, in order.",
  LOOKBOOK: "Photographs for the lookbook and Instagram strip.",
};

export default async function ContentsPage({ searchParams }: PageProps<"/admin/contents">) {
  await requireAdmin("contents");
  const [hero, tryOnModels] = await Promise.all([loadHero(), loadTryOnModels()]);
  const sp = await searchParams;
  const kind = (Object.keys(CONTENT_KINDS) as ContentKind[]).includes(sp.kind as ContentKind) ? (sp.kind as ContentKind) : "BANNER";
  const [entries, counts] = await Promise.all([
    db.contentEntry.findMany({ where: { kind }, orderBy: ORDERED.includes(kind) ? { sortOrder: "asc" } : { updatedAt: "desc" } }),
    db.contentEntry.groupBy({ by: ["kind"], _count: true }),
  ]);
  const ordered = ORDERED.includes(kind);

  const row = (e: (typeof entries)[number]) => (
    <Link href={`/admin/contents/${e.id}`} className="flex items-center gap-3 px-1 py-3 hover:bg-world-text/[0.02]">
      {e.image ? <Thumb src={e.image} size="size-12" /> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{e.title}</span>
        <span className="block truncate text-[0.8rem] text-world-muted">
          {kind === "PAGE" || kind === "POST" ? `/${kind === "POST" ? "journal/" : ""}${e.slug}` : (e.link ?? "No link")}
          {" · "}
          {e.status === "SCHEDULED" && e.publishAt ? `Publishes ${dateTime(e.publishAt)}` : `Updated ${date(e.updatedAt)}`}
        </span>
      </span>
      <StatusBadge map={CONTENT_STATUS} value={e.status} />
    </Link>
  );

  return (
    <>
      <PageHeader title="Contents" subtitle="The words and pictures of the storefront, without touching code." />
      <PageBody className="flex flex-col gap-6">
        <Link href="/admin/contents/hero" className="group flex items-center gap-4 rounded-[14px] border border-(--admin-line) bg-house-white p-3 pr-5 shadow-[0_1px_2px_rgba(22,18,14,0.04)] transition-colors hover:border-house-gold-deep/40">
          <span aria-hidden className="relative h-16 w-28 shrink-0 overflow-hidden rounded-[10px] bg-house-black">
            {/* eslint-disable-next-line @next/next/no-img-element -- the hero now */}
            <img src={hero.photo?.src ?? "/assets/hero/veil-arches.jpg"} alt="" className="size-full object-cover" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.95rem] font-medium">Home page pictures</span>
            <span className="block text-[0.82rem] text-world-muted">{hero.photo || hero.arch ? "Your own photographs open the home page." : "The house's own photographs open the home page. Change them, keeping the animation."}</span>
          </span>
          <span className="text-[0.84rem] font-medium text-house-gold-deep group-hover:underline">Change →</span>
        </Link>
        <Link href="/admin/contents/try-on" className="group -mt-3 flex items-center gap-4 rounded-[14px] border border-(--admin-line) bg-house-white p-3 pr-5 shadow-[0_1px_2px_rgba(22,18,14,0.04)] transition-colors hover:border-house-gold-deep/40">
          <span aria-hidden className="flex h-16 w-28 shrink-0 gap-0.5 overflow-hidden rounded-[10px] bg-world-text/[0.05]">
            {tryOnModels.slice(0, 3).map((m) => (
              // eslint-disable-next-line @next/next/no-img-element -- a thumbnail
              <img key={m.id} src={m.src} alt="" className="h-full min-w-0 flex-1 object-cover object-top" />
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.95rem] font-medium">Try-on models</span>
            <span className="block text-[0.82rem] text-world-muted">{tryOnModels.length ? `${tryOnModels.length} ${tryOnModels.length === 1 ? "model" : "models"} shoppers can see a piece on.` : "No models yet: add four to six for “See it on a model”."}</span>
          </span>
          <span className="text-[0.84rem] font-medium text-house-gold-deep group-hover:underline">Manage →</span>
        </Link>
        <Tabs current={kind} tabs={(Object.entries(CONTENT_KINDS) as [ContentKind, string][]).map(([k, label]) => ({ id: k, label, href: `/admin/contents?kind=${k}`, count: counts.find((c) => c.kind === k)?._count }))} />
        <Card
          title={CONTENT_KINDS[kind]}
          action={
            !(kind === "ANNOUNCEMENT" && entries.length) && (
              <ButtonLink href={`/admin/contents/new?kind=${kind}`} variant="primary" small>
                <PlusIcon /> Add
              </ButtonLink>
            )
          }
          bodyClassName="px-4 py-2 md:px-5"
        >
          <p className="py-2 text-[0.86rem] text-world-muted">{ABOUT[kind]}{ordered && entries.length > 1 ? " Drag to reorder." : ""}</p>
          {entries.length === 0 ? (
            <EmptyState icon={<ContentsIcon />} title={`No ${CONTENT_KINDS[kind].toLowerCase()} yet`} body="Add the first, as a draft until it is ready." action={<ButtonLink href={`/admin/contents/new?kind=${kind}`} variant="primary">Add</ButtonLink>} />
          ) : ordered ? (
            <SortableList label={CONTENT_KINDS[kind]} save={reorderContent} items={entries.map((e) => ({ id: e.id, node: row(e) }))} />
          ) : (
            <ul>
              {entries.map((e) => (
                <li key={e.id} className="border-b border-world-text/6 last:border-0">
                  {row(e)}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </PageBody>
    </>
  );
}
