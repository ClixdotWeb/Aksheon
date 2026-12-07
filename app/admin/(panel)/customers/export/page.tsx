import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { ButtonLink, card } from "@/components/admin/ui";

export const instant = false;
export const metadata: Metadata = { title: "Export customers" };

/** Before a list of customers leaves the house: who, what, and a reminder of the care it needs. */
export default async function ExportReview({ searchParams }: PageProps<"/admin/customers/export">) {
  await requireAdmin("customers");
  const ids = String((await searchParams).ids ?? "").split(",").filter(Boolean).slice(0, 5000);
  const customers = await db.customer.findMany({ where: { id: { in: ids } }, select: { name: true, marketingConsent: true }, orderBy: { name: "asc" } });
  const consenting = customers.filter((c) => c.marketingConsent).length;
  return (
    <>
      <PageHeader title="Export customers" subtitle="Check what will be downloaded." back={{ href: "/admin/customers", label: "Customers" }} />
      <PageBody>
        <section className={`${card} mx-auto max-w-2xl p-6`}>
          <p className="font-display text-[2rem] font-light">{customers.length} customers</p>
          <p className="mt-1 text-[0.88rem] text-world-muted">{customers.slice(0, 8).map((c) => c.name).join(", ")}{customers.length > 8 ? ` and ${customers.length - 8} more` : ""}</p>
          <p className="mt-5 text-[0.84rem] font-medium">The file will hold</p>
          <p className="mt-1 text-[0.86rem] text-world-muted">Name, email, phone, city, orders, total spent, last order, date joined, tags, marketing consent, status.</p>
          <div className="mt-5 rounded-[12px] border border-house-gold/40 bg-house-gold/[0.07] p-4 text-[0.86rem] leading-relaxed">
            This is personal data. Keep the file within the team, delete it when done, and use it to contact only the {consenting} who agreed to marketing{consenting < customers.length ? ` (not the other ${customers.length - consenting})` : ""}.
          </div>
          <div className="mt-6 flex gap-2">
            <ButtonLink href={`/admin/export/customers?ids=${ids.join(",")}`} external variant="primary">
              Download CSV
            </ButtonLink>
            <ButtonLink href="/admin/customers" variant="ghost">
              Cancel
            </ButtonLink>
          </div>
        </section>
      </PageBody>
    </>
  );
}
