import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { CONTENT_KINDS, type ContentKind } from "@/lib/admin/constants";
import { ContentForm } from "@/components/admin/ContentForm";
import { ActionButton } from "@/components/admin/forms";
import { EyeIcon, TrashIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { ButtonLink } from "@/components/admin/ui";
import { deleteContent, saveContent } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Edit content" };

/** datetime-local's value, in India's time. */
const local = (d: Date | null) => (d ? new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 16) : "");

export default async function EditContent({ params }: PageProps<"/admin/contents/[id]">) {
  await requireAdmin("contents");
  const c = await db.contentEntry.findUnique({ where: { id: (await params).id } });
  if (!c) notFound();
  const extra = readJson<{ column?: string; subtitle?: string; cta?: string }>(c.data, {});
  return (
    <>
      <PageHeader
        title={c.title}
        subtitle={CONTENT_KINDS[c.kind as ContentKind]}
        back={{ href: `/admin/contents?kind=${c.kind}`, label: "Contents" }}
        actions={
          <>
            <ButtonLink href={`/admin/contents/${c.id}/preview`} small>
              <EyeIcon /> Preview
            </ButtonLink>
            <ActionButton action={deleteContent} values={{ id: c.id }} variant="danger" confirm={{ title: `Delete “${c.title}”?`, body: "It is removed from the storefront and cannot be brought back.", label: "Delete", danger: true }}>
              <TrashIcon /> Delete
            </ActionButton>
          </>
        }
      />
      <PageBody>
        <ContentForm
          action={saveContent}
          values={{ id: c.id, kind: c.kind as ContentKind, title: c.title, slug: c.slug ?? "", body: c.body, image: c.image ?? "", link: c.link ?? "", status: c.status, publishAt: local(c.publishAt), column: extra.column ?? "", subtitle: extra.subtitle ?? "", cta: extra.cta ?? "" }}
        />
      </PageBody>
    </>
  );
}
