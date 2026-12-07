import type { Metadata } from "next";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { duplicatePairs } from "@/lib/admin/customers";
import { date } from "@/lib/admin/format";
import { ActionForm, SubmitButton } from "@/components/admin/forms";
import { PageBody, PageHeader } from "@/components/admin/PageHeader";
import { ButtonLink, card, EmptyState } from "@/components/admin/ui";
import { CustomersIcon } from "@/components/admin/icons";
import { mergeCustomers } from "../actions";

export const instant = false;
export const metadata: Metadata = { title: "Merge accounts" };

/** Two accounts side by side: choose what to keep of each, see what moves, then merge. */
export default async function Merge({ searchParams }: PageProps<"/admin/customers/merge">) {
  await requireAdmin("customers");
  const sp = await searchParams;
  const pairs = await duplicatePairs();
  const a = typeof sp.a === "string" ? sp.a : pairs[0]?.a;
  const b = typeof sp.b === "string" ? sp.b : pairs[0]?.b;
  const [x, y] = await Promise.all(
    [a, b].map((id) => (id ? db.customer.findUnique({ where: { id }, include: { _count: { select: { orders: true, returns: true, reviews: true, tickets: true, measurements: true } } } }) : null)),
  );
  if (!x || !y) {
    return (
      <>
        <PageHeader title="Merge accounts" back={{ href: "/admin/customers", label: "Customers" }} />
        <PageBody>
          <div className={card}>
            <EmptyState icon={<CustomersIcon />} title="No duplicates found" body="Accounts with the same phone, or the same name in the same city, appear here." />
          </div>
        </PageBody>
      </>
    );
  }
  // The older account is kept by default
  const [keep, gone] = x.createdAt <= y.createdAt ? [x, y] : [y, x];
  const fields = [
    ["name", "Name"],
    ["email", "Email"],
    ["phone", "Phone"],
    ["city", "City"],
  ] as const;
  const why = pairs.find((p) => (p.a === keep.id && p.b === gone.id) || (p.a === gone.id && p.b === keep.id))?.why;
  return (
    <>
      <PageHeader title="Merge accounts" subtitle={why ? `${why}: probably the same person.` : "Two accounts, one person."} back={{ href: "/admin/customers", label: "Customers" }} />
      <PageBody>
        <ActionForm action={mergeCustomers} confirm={{ title: "Merge these accounts?", body: `${gone.name}'s account goes; everything it holds moves to the account kept. This cannot be undone.`, label: "Merge" }} className={`${card} mx-auto max-w-3xl overflow-hidden`}>
          <input type="hidden" name="keep" value={keep.id} />
          <input type="hidden" name="gone" value={gone.id} />
          <table className="w-full text-left text-[0.9rem]">
            <thead className="border-b border-(--admin-line) bg-(--admin-canvas)/55 text-[0.78rem] text-world-muted">
              <tr>
                <th className="px-5 py-3 font-medium" />
                <th className="px-5 py-3 font-medium">Kept · joined {date(keep.createdAt)}</th>
                <th className="px-5 py-3 font-medium">Merged in · joined {date(gone.createdAt)}</th>
              </tr>
            </thead>
            <tbody>
              {fields.map(([k, label]) => (
                <tr key={k} className="border-b border-(--admin-line)">
                  <th scope="row" className="px-5 py-3 font-normal text-world-muted">{label}</th>
                  {[["keep", keep[k]], ["gone", gone[k]]].map(([side, v]) => (
                    <td key={side} className="px-5 py-3">
                      <label className="flex cursor-pointer items-center gap-2.5">
                        <input type="radio" name={k} value={side ?? ""} defaultChecked={side === "keep" ? Boolean(keep[k]) || !gone[k] : !keep[k] && Boolean(gone[k])} disabled={!v} className="accent-[var(--house-ink)]" />
                        <span className={v ? "" : "text-world-muted"}>{v || "—"}</span>
                      </label>
                    </td>
                  ))}
                </tr>
              ))}
              {[
                ["Orders", keep._count.orders, gone._count.orders],
                ["Returns", keep._count.returns, gone._count.returns],
                ["Reviews", keep._count.reviews, gone._count.reviews],
                ["Support tickets", keep._count.tickets, gone._count.tickets],
                ["Measurements", keep._count.measurements, gone._count.measurements],
                ["Tags", readJson<string[]>(keep.tags, []).join(", ") || "—", readJson<string[]>(gone.tags, []).join(", ") || "—"],
              ].map(([label, k, g]) => (
                <tr key={String(label)} className="border-b border-(--admin-line)">
                  <th scope="row" className="px-5 py-3 font-normal text-world-muted">{label}</th>
                  <td className="px-5 py-3">{k}</td>
                  <td className="px-5 py-3">{g} <span className="text-[0.76rem] text-house-gold-deep">→ moves over</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-[0.8rem] text-world-muted">Addresses, wishlists, tags and notes are combined; marketing consent is kept if either gave it.</p>
            <div className="flex gap-2">
              <ButtonLink href="/admin/customers" variant="ghost">Not the same person</ButtonLink>
              <SubmitButton>Merge into one</SubmitButton>
            </div>
          </div>
        </ActionForm>
      </PageBody>
    </>
  );
}
