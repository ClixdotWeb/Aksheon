import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CONTENT_KINDS, type ContentKind } from "@/lib/admin/constants";
import { markdownToHtml } from "@/lib/markdown";
import { Ornament } from "@/components/house/Ornament";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { ButtonLink } from "@/components/admin/ui";

export const instant = false;
export const metadata: Metadata = { title: "Preview" };

// How the entry reads on the storefront: the house's type and spacing, as saved (drafts included).
export default async function PreviewContent({ params }: PageProps<"/admin/contents/[id]/preview">) {
  await requireAdmin("contents");
  const c = await db.contentEntry.findUnique({ where: { id: (await params).id } });
  if (!c) notFound();
  const extra = readJson<{ subtitle?: string; cta?: string }>(c.data, {});
  return (
    <>
      <PageHeader title="Preview" subtitle={`${CONTENT_KINDS[c.kind as ContentKind]} · as saved${c.status !== "PUBLISHED" ? " (not yet on the site)" : ""}`} back={{ href: `/admin/contents/${c.id}`, label: "Back to editing" }} actions={<ButtonLink href={`/admin/contents/${c.id}`} small>Edit</ButtonLink>} />
      <PageBody>
        <article className="mx-auto max-w-3xl rounded-2xl border border-world-text/10 bg-house-ivory px-6 py-14 md:px-14">
          {c.kind === "ANNOUNCEMENT" ? (
            <p className="label-caps bg-house-black px-4 py-3 text-center text-[0.62rem] text-house-champagne">{c.title}</p>
          ) : (
            <>
              {c.image && (
                // eslint-disable-next-line @next/next/no-img-element -- a preview of any upload
                <img src={c.image} alt="" className="mb-10 aspect-[16/9] w-full rounded-xl object-cover" />
              )}
              <header className="text-center">
                <p className="label-caps text-world-accent-alt">{c.kind === "POST" ? "Journal" : "The House"}</p>
                <h1 className="mt-5 font-display text-5xl font-light">{c.title}</h1>
                {extra.subtitle && <p className="mt-4 text-world-muted">{extra.subtitle}</p>}
                <Ornament className="mx-auto mt-10 w-40" />
              </header>
              <div className="admin-prose mx-auto mt-10 max-w-[40rem] text-[1.02rem] leading-[1.8] text-world-muted" dangerouslySetInnerHTML={{ __html: markdownToHtml(c.body) }} />
              {extra.cta && c.link && <p className="mt-10 text-center"><span className="label-caps inline-flex min-h-12 items-center rounded-full border border-world-text px-8 text-[0.66rem]">{extra.cta}</span></p>}
            </>
          )}
        </article>
      </PageBody>
    </>
  );
}
