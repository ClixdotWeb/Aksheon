import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { CONTENT_KINDS, type ContentKind } from "@/lib/admin/constants";
import { ContentForm } from "@/components/admin/ContentForm";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { saveContent } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "New content" };

export default async function NewContent({ searchParams }: PageProps<"/admin/contents/new">) {
  await requireAdmin("contents");
  const k = String((await searchParams).kind ?? "PAGE");
  const kind = (k in CONTENT_KINDS ? k : "PAGE") as ContentKind;
  return (
    <>
      <PageHeader title={`New: ${CONTENT_KINDS[kind]}`} back={{ href: `/admin/contents?kind=${kind}`, label: "Contents" }} />
      <PageBody>
        <ContentForm action={saveContent} values={{ kind, title: "", slug: "", body: "", image: "", link: "", status: "DRAFT", publishAt: "", column: "", subtitle: "", cta: "" }} />
      </PageBody>
    </>
  );
}
