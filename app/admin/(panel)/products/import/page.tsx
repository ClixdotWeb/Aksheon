import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin/auth";
import { FileInput } from "@/components/admin/editors";
import { ActionForm, SubmitButton } from "@/components/admin/forms";
import { DownloadIcon } from "@/components/admin/icons";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { ButtonLink, Card } from "@/components/admin/ui";
import { importProducts } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Import products" };

export default async function ImportProducts() {
  await requireAdmin("products");
  return (
    <>
      <PageHeader title="Import products" subtitle="Add or update many products at once from a spreadsheet." back={{ href: "/admin/products", label: "Products" }} />
      <PageBody>
        <Card title="From a CSV file" className="max-w-2xl">
          <ol className="mb-6 flex list-decimal flex-col gap-2 pl-5 text-[0.92rem] leading-relaxed text-world-muted">
            <li>Export the products to get a file laid out the right way.</li>
            <li>Edit it, or add rows, in any spreadsheet. A row whose Slug matches an existing product updates it; any other adds a new one (as One size).</li>
            <li>Images: their addresses, separated by semicolons. Categories: by name, as they are in Categories.</li>
          </ol>
          <ButtonLink href="/admin/export/products" external small className="mb-6">
            <DownloadIcon /> Export the current products
          </ButtonLink>
          <ActionForm action={importProducts} className="flex flex-col gap-5">
            <FileInput name="file" label="CSV file" accept=".csv,text/csv" />
            <div>
              <SubmitButton>Import</SubmitButton>
            </div>
          </ActionForm>
        </Card>
      </PageBody>
    </>
  );
}
