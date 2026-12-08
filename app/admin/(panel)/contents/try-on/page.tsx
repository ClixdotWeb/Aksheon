import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { loadTryOnModels } from "@/lib/tryon/models";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { TryOnModelsEditor } from "@/components/admin/TryOnModelsEditor";

export const instant = false;
export const metadata: Metadata = { title: "Try-on models" };

/** The house's model photographs a shopper can choose for the virtual try-on. */
export default async function TryOnModelsPage() {
  await requireAdmin("contents");
  const models = await loadTryOnModels();
  return (
    <>
      <PageHeader title="Try-on models" subtitle="The models a shopper can see a piece on. Four to six, of different builds and skin tones." back={{ href: "/admin/contents", label: "Contents" }} />
      <PageBody>
        <TryOnModelsEditor current={models.map((m) => ({ src: m.src, alt: m.label }))} />
      </PageBody>
    </>
  );
}
