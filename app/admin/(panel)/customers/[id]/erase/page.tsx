import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { ActionForm, Input, SubmitButton } from "@/components/admin/forms";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { ButtonLink, card } from "@/components/admin/ui";
import { eraseCustomer } from "../../actions";

export const instant = false;
export const metadata: Metadata = { title: "Delete customer data" };

/** A customer's request to be forgotten (DPDP Act): what goes, what stays and why, then confirm. */
export default async function Erase({ params }: PageProps<"/admin/customers/[id]/erase">) {
  await requireAdmin("customers");
  const { id } = await params;
  const c = await db.customer.findUnique({ where: { id }, include: { _count: { select: { orders: true, returns: true, measurements: true, reviews: true, tickets: true, events: true } } } });
  if (!c) notFound();
  const n = c._count;
  return (
    <>
      <PageHeader title={`Delete ${c.name}'s data`} subtitle="When a customer asks to be forgotten." back={{ href: `/admin/customers/${id}`, label: c.name }} />
      <PageBody>
        <section className={`${card} mx-auto flex max-w-2xl flex-col gap-5 p-6`}>
          <div>
            <p className="text-[0.95rem] font-medium">Erased for good</p>
            <ul className="mt-2 list-disc pl-5 text-[0.88rem] leading-relaxed">
              <li>Their account: name, email, phone, addresses, tags, notes, birthday and style profile</li>
              <li>{n.measurements} measurement {n.measurements === 1 ? "record" : "records"} and {n.events} timeline {n.events === 1 ? "entry" : "entries"}</li>
              <li>Their newsletter sign-up and contact-page messages</li>
            </ul>
          </div>
          <div>
            <p className="text-[0.95rem] font-medium">Kept, without their details</p>
            <ul className="mt-2 list-disc pl-5 text-[0.88rem] leading-relaxed">
              <li>{n.orders} {n.orders === 1 ? "order" : "orders"} and {n.returns} {n.returns === 1 ? "return" : "returns"}: tax law requires the house to keep invoices; their name, email, phone and address are replaced</li>
              <li>{n.reviews} {n.reviews === 1 ? "review" : "reviews"}, signed “A client”, and {n.tickets} support {n.tickets === 1 ? "ticket" : "tickets"}, unlinked</li>
            </ul>
          </div>
          <p className="rounded-[12px] bg-(--admin-canvas)/70 p-4 text-[0.84rem] leading-relaxed text-world-muted">
            Export their data first if they asked for a copy. This cannot be undone.
          </p>
          <ActionForm action={eraseCustomer} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={c.id} />
            <Input label="Type ERASE to confirm" name="confirm" autoComplete="off" />
            <div className="flex gap-2">
              <SubmitButton variant="danger">Delete their data</SubmitButton>
              <ButtonLink href={`/admin/customers/${id}/data`} external>
                Export first
              </ButtonLink>
            </div>
          </ActionForm>
        </section>
      </PageBody>
    </>
  );
}
