import type { Metadata } from "next";
import { db, readJson } from "@/lib/db";
import { requireAdmin } from "@/lib/admin/auth";
import { PAYMENT_METHOD } from "@/lib/admin/constants";
import { date, money, orderNo } from "@/lib/admin/format";
import { getSetting } from "@/lib/admin/log";
import { PrintNow } from "./PrintNow";

export const metadata: Metadata = { title: "Print" };
export const instant = false;

type Address = { name?: string; line1?: string; line2?: string; city?: string; state?: string; pincode?: string; phone?: string };
const lines = (a: Address) => [a.name, a.line1, a.line2, [a.city, a.state, a.pincode].filter(Boolean).join(", "), a.phone].filter(Boolean) as string[];

// Invoices and packing slips, one order a page, ready for the printer (or to save as PDF).
export default async function PrintPage({ searchParams }: PageProps<"/admin/print">) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const type = sp.type === "slip" ? "slip" : "invoice";
  const ids = String(sp.ids ?? "").split(",").filter(Boolean).slice(0, 100);
  const [orders, store] = await Promise.all([
    db.order.findMany({ where: { id: { in: ids } }, include: { items: true }, orderBy: { number: "asc" } }),
    getSetting("store", { name: "Akshéon", tagline: "The House of Akshat Nair", email: "", phone: "", address: "", gstin: "" }),
  ]);

  return (
    <main className="bg-house-white text-house-ink print:bg-transparent">
      <PrintNow count={orders.length} />
      {orders.map((o) => {
        const ship = readJson<Address>(o.shippingAddress, {});
        return (
          <article key={o.id} className="mx-auto max-w-[52rem] break-after-page px-10 py-12 print:px-0 print:py-0">
            <header className="flex items-start justify-between gap-8 border-b border-house-ink/15 pb-6">
              <div>
                <p className="font-display text-[2rem] font-light leading-none">{store.name}</p>
                <p className="label-caps mt-2 text-[0.55rem] text-house-ink/60">{store.tagline}</p>
                {store.address && <p className="mt-3 max-w-xs whitespace-pre-line text-[0.8rem] text-house-ink/70">{store.address}</p>}
                {store.gstin && <p className="mt-1 text-[0.8rem] text-house-ink/70">GSTIN {store.gstin}</p>}
              </div>
              <div className="text-right">
                <p className="label-caps text-[0.62rem]">{type === "invoice" ? "Tax invoice" : "Packing slip"}</p>
                <p className="mt-2 font-display text-[1.5rem]">{orderNo(o.number)}</p>
                <p className="text-[0.84rem] text-house-ink/70">{date(o.createdAt)}</p>
              </div>
            </header>
            <section className="grid grid-cols-2 gap-8 py-6 text-[0.88rem]">
              <div>
                <p className="label-caps mb-2 text-[0.55rem] text-house-ink/60">Deliver to</p>
                {lines(ship).map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </div>
              <div>
                <p className="label-caps mb-2 text-[0.55rem] text-house-ink/60">Customer</p>
                <p>{o.name}</p>
                <p>{o.email}</p>
                {type === "invoice" && <p className="mt-2 text-house-ink/70">Paid by {PAYMENT_METHOD[o.paymentMethod as keyof typeof PAYMENT_METHOD] ?? o.paymentMethod}</p>}
              </div>
            </section>
            <table className="w-full border-collapse text-[0.88rem]">
              <thead>
                <tr className="border-y border-house-ink/15 text-left">
                  <th className="py-2 font-normal">Piece</th>
                  <th className="py-2 font-normal">Size</th>
                  <th className="py-2 text-center font-normal">Qty</th>
                  {type === "invoice" && <th className="py-2 text-right font-normal">Price</th>}
                  {type === "invoice" && <th className="py-2 text-right font-normal">Amount</th>}
                  {type === "slip" && <th className="py-2 text-right font-normal">Packed</th>}
                </tr>
              </thead>
              <tbody>
                {o.items.map((it) => (
                  <tr key={it.id} className="border-b border-house-ink/8">
                    <td className="py-2.5">{it.name}</td>
                    <td className="py-2.5">{it.size ?? "—"}</td>
                    <td className="py-2.5 text-center">{it.qty}</td>
                    {type === "invoice" && <td className="py-2.5 text-right tabular-nums">{money(it.price)}</td>}
                    {type === "invoice" && <td className="py-2.5 text-right tabular-nums">{money(it.price * it.qty)}</td>}
                    {type === "slip" && <td className="py-2.5 text-right">☐</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {type === "invoice" && (
              <dl className="ml-auto mt-4 max-w-xs text-[0.88rem]">
                {[
                  ["Subtotal", money(o.subtotal)],
                  ...(o.discount ? [["Discount", `− ${money(o.discount)}`]] : []),
                  ["Shipping", o.shippingFee ? money(o.shippingFee) : "Free"],
                  ["Of which GST", money(o.tax)],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between py-0.5">
                    <dt className="text-house-ink/70">{k}</dt>
                    <dd className="tabular-nums">{v}</dd>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-house-ink/15 pt-2 font-display text-[1.2rem]">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{money(o.total)}</dd>
                </div>
              </dl>
            )}
            <p className="mt-12 text-center text-[0.78rem] text-house-ink/60">Thank you for choosing the House of Akshat Nair.{store.email && ` · ${store.email}`}</p>
          </article>
        );
      })}
      {orders.length === 0 && <p className="p-12 text-center">No orders to print.</p>}
    </main>
  );
}
