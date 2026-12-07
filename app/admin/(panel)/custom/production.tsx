import Link from "next/link";
import { db } from "@/lib/db";
import { MATERIAL_KINDS } from "@/lib/admin/constants";
import { isoDay } from "@/lib/admin/format";
import { ActionButton, ActionForm, Input, Select, SubmitButton, Toggle } from "@/components/admin/forms";
import { Badge, card, Thumb } from "@/components/admin/ui";
import { adjustMaterial, deleteMaterial, reorderMaterial, saveMaterial, saveTailor } from "./studio-actions";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Production: who carries how much work (so it is shared fairly), and the materials in hand. */
export async function Production() {
  const today = isoDay(new Date());
  const [tailors, unassigned, materials] = await Promise.all([
    db.tailor.findMany({
      orderBy: [{ active: "desc" }, { name: "asc" }],
      include: { items: { where: { stage: { not: "SHIPPED" }, order: { status: { notIn: ["CANCELLED", "REFUNDED"] } } }, select: { id: true, name: true, image: true, dueDate: true } }, alterations: { where: { status: { not: "DONE" } }, select: { id: true } } },
    }),
    db.orderItem.count({ where: { stage: { notIn: ["SHIPPED"], not: null }, tailorId: null, order: { status: { notIn: ["CANCELLED", "REFUNDED"] } } } }),
    db.rawMaterial.findMany({ orderBy: [{ kind: "asc" }, { name: "asc" }], include: { _count: { select: { options: true } } } }),
  ]);

  return (
    <div className="flex flex-col gap-8">
      {/* Workload */}
      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-[0.95rem] font-medium">Workload</h2>
          <p className="text-[0.8rem] text-world-muted">{unassigned ? <Link href="/admin/custom" className="font-medium text-house-gold-deep hover:underline">{unassigned} {unassigned === 1 ? "piece is" : "pieces are"} not assigned yet →</Link> : "Every piece in work is assigned."}</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {tailors.map((t) => {
            const open = t.items.length + t.alterations.length;
            const load = open / Math.max(1, t.capacity);
            const late = t.items.filter((i) => i.dueDate && isoDay(i.dueDate) < today).length;
            return (
              <li key={t.id} className={`${card} flex flex-col p-4 ${t.active ? "" : "opacity-60"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[0.95rem] font-medium">{t.name}</p>
                    <p className="text-[0.78rem] text-world-muted">
                      {t.role}
                      {t.skills ? ` · ${t.skills}` : ""}
                    </p>
                  </div>
                  {!t.active ? <Badge>Away</Badge> : load > 1 ? <Badge tone="bad">Over capacity</Badge> : load >= 0.8 ? <Badge tone="gold">Nearly full</Badge> : <Badge tone="good">Has room</Badge>}
                </div>
                <div className="mt-4 flex items-baseline justify-between text-[0.84rem]">
                  <span>
                    <span className="font-display text-[1.6rem] font-light tabular-nums">{open}</span>
                    <span className="text-world-muted"> of {t.capacity} pieces</span>
                  </span>
                  {late > 0 && <span className="text-[0.78rem] font-medium text-house-oxblood">{late} late</span>}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-world-text/[0.07]">
                  <div className={`h-1.5 rounded-full ${load > 1 ? "bg-house-oxblood" : load >= 0.8 ? "bg-house-gold" : "bg-house-moss"}`} style={{ width: `${Math.min(100, load * 100)}%` }} />
                </div>
                {t.items.length > 0 && (
                  <div className="mt-3 flex -space-x-2">
                    {t.items.slice(0, 7).map((i) => (
                      <Link key={i.id} href={`/admin/custom?item=${i.id}`} title={i.name} className="rounded-lg ring-2 ring-house-white">
                        <Thumb src={i.image} size="size-9" />
                      </Link>
                    ))}
                    {t.items.length > 7 && <span className="flex size-9 items-center justify-center rounded-lg bg-(--admin-canvas) text-[0.72rem] ring-2 ring-house-white">+{t.items.length - 7}</span>}
                  </div>
                )}
                <details className="mt-auto pt-3">
                  <summary className="cursor-pointer text-[0.78rem] text-world-muted hover:text-world-text">Edit</summary>
                  <ActionForm action={saveTailor} className="mt-3 flex flex-col gap-3">
                    <input type="hidden" name="id" value={t.id} />
                    <Input label="Name" name="name" defaultValue={t.name} />
                    <div className="grid grid-cols-2 gap-3">
                      <Select label="Role" name="role" defaultValue={t.role} options={[["Tailor", "Tailor"], ["Embroiderer", "Embroiderer"], ["Cutter", "Cutter"], ["Vendor", "Outside workshop"]]} />
                      <Input label="Pieces at once" name="capacity" inputMode="numeric" defaultValue={String(t.capacity)} />
                    </div>
                    <Input label="Phone" name="phone" defaultValue={t.phone ?? ""} />
                    <Input label="Good at" name="skills" defaultValue={t.skills ?? ""} placeholder="e.g. Sherwanis, zardozi" />
                    <Toggle label="Taking work" name="active" defaultChecked={t.active} />
                    <div>
                      <SubmitButton variant="outline" small>
                        Save
                      </SubmitButton>
                    </div>
                  </ActionForm>
                </details>
              </li>
            );
          })}
          <li className="rounded-[14px] border border-dashed border-world-text/20 p-4">
            <p className="text-[0.95rem] font-medium">Add a tailor or workshop</p>
            <ActionForm action={saveTailor} reset className="mt-3 flex flex-col gap-3">
              <Input label="Name" name="name" placeholder="e.g. Ramesh Kumar" />
              <div className="grid grid-cols-2 gap-3">
                <Select label="Role" name="role" options={[["Tailor", "Tailor"], ["Embroiderer", "Embroiderer"], ["Cutter", "Cutter"], ["Vendor", "Outside workshop"]]} />
                <Input label="Pieces at once" name="capacity" inputMode="numeric" defaultValue="5" />
              </div>
              <Input label="Good at" name="skills" placeholder="e.g. Kurtas, blouses" />
              <div>
                <SubmitButton small>Add</SubmitButton>
              </div>
            </ActionForm>
          </li>
        </ul>
      </section>

      {/* Materials */}
      <section className={card}>
        <header className="flex min-h-[3.25rem] flex-wrap items-center justify-between gap-3 border-b border-(--admin-line) px-5 md:px-6">
          <h2 className="text-[0.95rem] font-medium">Materials</h2>
          <span className="text-[0.8rem] text-world-muted">A fabric linked to an option hides that option by itself when it runs out.</span>
        </header>
        {materials.length === 0 ? (
          <p className="px-6 py-8 text-center text-[0.88rem] text-world-muted">No materials yet. Add the fabrics, buttons and threads the atelier keeps.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-[0.875rem]">
              <thead className="border-b border-(--admin-line) bg-(--admin-canvas)/55 text-[0.75rem] text-world-muted">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Material</th>
                  <th className="px-3 py-2.5 text-right font-medium">In hand</th>
                  <th className="px-3 py-2.5 font-medium">State</th>
                  <th className="px-3 py-2.5 font-medium">Came in / used</th>
                  <th className="px-5 py-2.5 text-right font-medium" />
                </tr>
              </thead>
              <tbody>
                {materials.map((m) => {
                  const out = m.stock <= 0;
                  const low = !out && m.lowAt > 0 && m.stock <= m.lowAt;
                  return (
                    <tr key={m.id} className="border-b border-(--admin-line) last:border-0">
                      <td className="px-5 py-3 align-top">
                        <p className="font-medium">{m.name}</p>
                        <p className="text-[0.76rem] text-world-muted">
                          {MATERIAL_KINDS[m.kind as keyof typeof MATERIAL_KINDS] ?? m.kind}
                          {m.supplier ? ` · ${m.supplier}` : ""}
                          {m._count.options ? ` · ${m._count.options} ${m._count.options === 1 ? "option" : "options"}` : ""}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right align-top tabular-nums">
                        <span className={`font-medium ${out ? "text-house-oxblood" : low ? "text-house-gold-deep" : ""}`}>
                          {fmt(m.stock)} {m.unit}
                        </span>
                        {m.lowAt > 0 && <span className="block text-[0.72rem] text-world-muted">low at {fmt(m.lowAt)}</span>}
                      </td>
                      <td className="px-3 py-3 align-top">
                        {out ? <Badge tone="bad">Out</Badge> : low ? <Badge tone="gold">Low</Badge> : <Badge tone="good">In stock</Badge>}
                        {m.reorderedAt && <span className="mt-1 block text-[0.72rem] text-world-muted">Reordered {m.reorderedAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>}
                      </td>
                      <td className="px-3 py-3 align-top">
                        <ActionForm action={adjustMaterial} reset className="flex items-center gap-1.5">
                          <input type="hidden" name="id" value={m.id} />
                          <input name="by" inputMode="decimal" placeholder="+10 or -2.5" aria-label={`Change ${m.name}`} className="min-h-8 w-24 rounded-lg border border-world-text/[0.14] bg-house-white px-2 text-[0.82rem] tabular-nums outline-none focus:border-house-gold-deep" />
                          <SubmitButton variant="ghost" small>
                            Update
                          </SubmitButton>
                        </ActionForm>
                      </td>
                      <td className="px-5 py-3 text-right align-top">
                        <div className="flex justify-end gap-1.5">
                          {(out || low) && (
                            <ActionButton action={reorderMaterial} values={{ id: m.id }} variant={m.reorderedAt ? "ghost" : "primary"}>
                              {m.reorderedAt ? "Reordered" : "Reorder"}
                            </ActionButton>
                          )}
                          {m.supplierContact && (
                            <a href={/@/.test(m.supplierContact) ? `mailto:${m.supplierContact}?subject=${encodeURIComponent(`Order: ${m.name}`)}` : `https://wa.me/${m.supplierContact.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(`Hello, we would like to order more ${m.name}.`)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-8 items-center rounded-lg px-2.5 text-[0.78rem] font-medium text-house-gold-deep hover:bg-house-gold/10">
                              Write to supplier
                            </a>
                          )}
                          <ActionButton action={deleteMaterial} values={{ id: m.id }} variant="ghost" confirm={{ title: `Remove ${m.name}?`, body: "Options linked to it stay, unlinked.", label: "Remove", danger: true }}>
                            Remove
                          </ActionButton>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <details className="border-t border-(--admin-line) px-5 py-4 md:px-6">
          <summary className="cursor-pointer text-[0.86rem] font-medium text-house-gold-deep">+ Add a material</summary>
          <ActionForm action={saveMaterial} reset className="mt-4 grid gap-3 sm:grid-cols-3">
            <Input label="Name" name="name" placeholder="e.g. Raw silk, ivory" />
            <Select label="Kind" name="kind" options={Object.entries(MATERIAL_KINDS)} />
            <Select label="Measured in" name="unit" options={[["m", "Metres"], ["pcs", "Pieces"], ["spools", "Spools"], ["kg", "Kilograms"]]} />
            <Input label="In hand" name="stock" inputMode="decimal" placeholder="0" />
            <Input label="Warn when at or below" name="lowAt" inputMode="decimal" placeholder="e.g. 5" />
            <Input label="Cost per unit (₹)" name="costPerUnit" inputMode="numeric" />
            <Input label="Supplier" name="supplier" />
            <Input label="Supplier's email or WhatsApp" name="supplierContact" />
            <div className="flex items-end">
              <SubmitButton>Add material</SubmitButton>
            </div>
          </ActionForm>
        </details>
      </section>
    </div>
  );
}
