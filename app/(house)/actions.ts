"use server";

import { db } from "@/lib/db";
import { notify } from "@/lib/admin/log";
import { refreshStorefront } from "@/lib/admin/storefront";
import { loadCatalogue } from "@/lib/commerce/catalogue";
import { isMeasures, type Measures } from "@/lib/measures";
import { money, orderNo } from "@/lib/admin/format";

// What the shop sends to the house: orders (with made-to-measure pieces), appointment requests and
// newsletter sign-ups. Everything is checked again here, never taken on trust from the page: prices
// and sizes come from the catalogue, quantities are bounded, contact details are validated.

const CUSTOM_SIZE = "Custom size"; // lib/bag's, repeated: that module is the browser's
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[\d\s-]{8,16}$/;
const clean = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

type Answer = { ok: true; message: string; data?: Record<string, unknown> } | { ok: false; message: string; field?: string };

// ── Orders ──────────────────────────────────────────────────────────────────

export type OrderInput = {
  lines: { slug: string; size: string; qty: number; measures?: Measures }[];
  email: string;
  phone: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  method: string;
};

/** GST included in an apparel price: 5% up to ₹ 2,500 a piece, 18% above. */
const gstIn = (unit: number, qty: number) => {
  const rate = unit <= 2500 ? 5 : 18;
  return Math.round((unit * qty * rate) / (100 + rate));
};

export async function placeOrder(input: OrderInput): Promise<Answer> {
  try {
    const name = clean(input.name, 120);
    const email = clean(input.email, 160).toLowerCase();
    const phone = clean(input.phone, 20);
    const address = clean(input.address, 300);
    const city = clean(input.city, 80);
    const state = clean(input.state, 80);
    const pincode = clean(input.pincode, 6);
    if (!name) return { ok: false, message: "Please give your full name.", field: "ck-name" };
    if (!EMAIL.test(email)) return { ok: false, message: "Please give an email address we can write to.", field: "ck-email" };
    if (!PHONE.test(phone)) return { ok: false, message: "Please give a phone number we can reach you on.", field: "ck-phone" };
    if (!address || !city || !state) return { ok: false, message: "Please give the full delivery address.", field: "ck-address" };
    if (!/^\d{6}$/.test(pincode)) return { ok: false, message: "Please give the six-digit pincode.", field: "ck-pincode" };
    const method = ["upi", "card", "netbanking"].includes(input.method) ? input.method : "upi";
    if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 30) return { ok: false, message: "Your bag is empty." };

    const catalogue = await loadCatalogue();
    const lines: { p: Awaited<ReturnType<typeof loadCatalogue>>[number]; qty: number; size: string; measures?: Measures }[] = [];
    for (const l of input.lines) {
      const p = catalogue.find((x) => x.slug === l.slug);
      if (!p) return { ok: false, message: "A piece in your bag is no longer available. Please remove it." };
      if (p.price === null) return { ok: false, message: `${p.name} has no price yet, so it cannot be ordered.` };
      const qty = Math.trunc(Number(l.qty));
      if (!(qty >= 1 && qty <= 10)) return { ok: false, message: "Please check the quantities." };
      const custom = l.size === CUSTOM_SIZE;
      if (custom) {
        if (!p.customizable || !isMeasures(l.measures)) return { ok: false, message: `Please give your measures for ${p.name} again.` };
      } else if (!p.variants.some((v) => v.size === l.size && v.available)) return { ok: false, message: `${p.name} in ${l.size} is no longer available.` };
      lines.push({ p, qty, size: l.size, measures: custom ? l.measures : undefined });
    }

    const subtotal = lines.reduce((n, l) => n + l.p.price! * l.qty, 0);
    const tax = lines.reduce((n, l) => n + gstIn(l.p.price!, l.qty), 0);
    const addressJson = JSON.stringify({ name, line1: address, city, state, pincode, country: "IN", phone });
    const rows = await db.product.findMany({ where: { slug: { in: lines.map((l) => l.p.slug) } }, include: { variants: true } });

    const order = await db.$transaction(async (tx) => {
      const customer = await tx.customer.upsert({ where: { email }, update: { name, phone }, create: { name, email, phone, addresses: JSON.stringify([JSON.parse(addressJson)]) } });
      if (customer.status === "BLOCKED") throw new Error("BLOCKED");
      const last = await tx.order.aggregate({ _max: { number: true } });
      const created = await tx.order.create({
        data: {
          number: Math.max(10240, last._max.number ?? 0) + 1,
          customerId: customer.id,
          name,
          email,
          phone,
          status: "PENDING",
          paymentStatus: "PENDING",
          paymentMethod: method === "upi" ? "UPI" : "RAZORPAY",
          subtotal,
          tax,
          total: subtotal,
          shippingAddress: addressJson,
          billingAddress: addressJson,
          pincode,
          state,
          items: {
            create: lines.map((l) => {
              const row = rows.find((r) => r.slug === l.p.slug);
              return {
                productId: row?.id ?? null,
                name: l.p.name,
                image: l.p.images.front?.src ?? null,
                size: l.size,
                qty: l.qty,
                price: l.p.price!,
                ...(l.measures && { custom: JSON.stringify(l.measures), stage: "RECEIVED", stageAt: new Date() }),
              };
            }),
          },
          events: { create: [{ kind: "STATUS", message: "Order placed on the shop" }] },
        },
      });
      // Ready-to-ship sizes leave the shelf (made-to-order and custom pieces are made for it).
      for (const l of lines) {
        const row = rows.find((r) => r.slug === l.p.slug);
        if (!row || row.madeToOrder || l.measures) continue;
        const v = row.variants.find((x) => x.size === l.size);
        if (!v) continue;
        const after = Math.max(0, v.stock - l.qty);
        await tx.variant.update({ where: { id: v.id }, data: { stock: after } });
        await tx.stockMovement.create({ data: { productId: row.id, variantId: v.id, change: after - v.stock, stockAfter: after, reason: "SALE", note: `Order ${orderNo(created.number)}`, adminName: "The shop" } });
      }
      return created;
    });

    const customCount = lines.filter((l) => l.measures).length;
    await notify("ORDER", `New order ${orderNo(order.number)}`, `${name} · ${money(order.total)}${customCount ? ` · ${customCount} made to measure` : ""}`, `/admin/orders/${order.id}`);
    if (customCount) await notify("CUSTOM", `Made to measure: ${orderNo(order.number)}`, `${customCount} ${customCount === 1 ? "piece" : "pieces"} for the atelier`, "/admin/custom");
    refreshStorefront();
    // TODO: hand over to Razorpay / Stripe here; the order stays "awaiting payment" until it is paid.
    return { ok: true, message: "Order placed.", data: { number: orderNo(order.number) } };
  } catch (e) {
    if (e instanceof Error && e.message === "BLOCKED") return { ok: false, message: "We could not place this order. Please contact the concierge." };
    console.error("[shop] order", e);
    return { ok: false, message: "Your order could not be placed. Please try again in a moment." };
  }
}

// ── Appointment requests (the contact page) ─────────────────────────────────

const ABOUT = { "custom-fit": "Custom fit", styling: "Styling", makeup: "Makeup", piece: "A piece", order: "An order", other: "Something else" } as const;

export async function requestAppointment(form: FormData): Promise<Answer> {
  try {
    const about = (Object.keys(ABOUT) as (keyof typeof ABOUT)[]).includes(form.get("about") as never) ? (form.get("about") as keyof typeof ABOUT) : "other";
    const name = clean(form.get("name"), 120);
    const email = clean(form.get("email"), 160).toLowerCase();
    const phone = clean(form.get("phone"), 20);
    const city = clean(form.get("city"), 80);
    const date = clean(form.get("date"), 10);
    const message = clean(form.get("message"), 4000);
    if (!name) return { ok: false, message: "Please give your name.", field: "name" };
    if (!EMAIL.test(email)) return { ok: false, message: "Please give an email address we can write to.", field: "email" };
    if (phone && !PHONE.test(phone)) return { ok: false, message: "That phone number does not look right.", field: "phone" };
    if (!message) return { ok: false, message: "Please write a few words.", field: "message" };
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: "That date does not look right.", field: "date" };
    const e = await db.enquiry.create({ data: { about, name, email, phone: phone || null, city: city || null, preferredDate: date || null, subject: `${ABOUT[about]}${city ? `, ${city}` : ""}`, message } });
    await notify("ENQUIRY", `${ABOUT[about]}: ${name}`, message.slice(0, 80), `/admin/enquiries?open=${e.id}`);
    return { ok: true, message: "Thank you. The house will write to you within one working day." };
  } catch (e) {
    console.error("[shop] appointment", e);
    return { ok: false, message: "Your request could not be sent. Please try again in a moment." };
  }
}

// ── Newsletter ──────────────────────────────────────────────────────────────

export async function joinNewsletter(form: FormData): Promise<Answer> {
  const email = clean(form.get("email"), 160).toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, message: "Please give a valid email address." };
  try {
    await db.subscriber.upsert({ where: { email }, update: { unsubscribed: false }, create: { email, source: clean(form.get("source"), 40) || "footer" } });
    return { ok: true, message: "Welcome to the house. Letters will follow." };
  } catch (e) {
    console.error("[shop] newsletter", e);
    return { ok: false, message: "That did not go through. Please try again." };
  }
}
