"use server";

import { db } from "@/lib/db";
import { notify } from "@/lib/admin/log";
import { refreshStorefront } from "@/lib/admin/storefront";
import { loadCatalogue } from "@/lib/commerce/catalogue";
import { isMeasures, type Measures } from "@/lib/measures";
import { money, orderNo } from "@/lib/admin/format";
import { checkPicked, describePicked, unitPrice, type Picked } from "@/lib/personalise";
import { couponDiscount, couponSummary, type CouponLike } from "@/lib/marketing";
import { quote, type DeliveryLine, type Zone } from "@/lib/delivery";
import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { getAllProfessionals } from "@/lib/cms";
import { doesMakeup, doesStyling, EVENT_BUDGETS, EVENT_KINDS, EVENTS, isBookableDate, LOCATIONS, type EventKind } from "@/lib/event-booking";
import { BUDGETS, CONSULTATION_MODES, consultationSlots, indiaZone, isTimeZone, OCCASIONS, SESSION_MINUTES, SIZES, writeSlot } from "@/lib/consultation";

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
  lines: { slug: string; size: string; qty: number; measures?: Measures; options?: Picked }[];
  email: string;
  phone: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  method: string;
  /** A coupon code typed at checkout */
  coupon?: string;
  /** The campaign whose link brought them (its code), and this visit's anonymous id */
  campaign?: string;
  session?: string;
  /** Agreed to hear from the house (unticked unless they tick it) */
  consent?: boolean;
  /** Pieces they saved on the shop */
  wishlist?: string[];
  /** STANDARD | PRIORITY */
  delivery?: string;
  /** A gift: a message for the card, and whether the packing slip leaves out the prices */
  gift?: { message?: string; hidePrices?: boolean } | null;
};

const zonesNow = async (): Promise<Zone[]> =>
  (await db.shippingZone.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } })).map((z) => ({ id: z.id, name: z.name, type: z.type, regions: z.regions, rateType: z.rateType, rate: z.rate, freeAbove: z.freeAbove, minDays: z.minDays, maxDays: z.maxDays, codEnabled: z.codEnabled }));

/** The checkout's delivery choices for a pincode: what each costs and when it arrives. */
export async function quoteDelivery(input: { pincode: string; lines: OrderInput["lines"] }): Promise<Answer> {
  try {
    const pincode = clean(input.pincode, 6);
    if (!/^[1-9]\d{5}$/.test(pincode)) return { ok: false, message: "Please give the six-digit pincode." };
    const catalogue = await loadCatalogue();
    const lines: DeliveryLine[] = [];
    for (const l of (input.lines ?? []).slice(0, 30)) {
      const p = catalogue.find((x) => x.slug === l.slug);
      if (!p) continue;
      const chosen = checkPicked(p, l.options);
      const custom = l.size === CUSTOM_SIZE || Boolean(chosen.ok && chosen.picked);
      lines.push({ unit: unitPrice(p, l.size, chosen.ok ? chosen.picked : undefined) ?? 0, qty: Math.max(1, Math.min(10, Math.trunc(Number(l.qty)) || 1)), madeToOrder: p.madeToOrder, leadTimeDays: p.leadTimeDays, custom, extraDays: l.size === CUSTOM_SIZE ? p.personalise?.sizeExtraDays : 0 });
    }
    const q = quote(pincode, lines, await zonesNow());
    if (!q) return { ok: false, message: "The house does not deliver to this pincode yet. Please write to the concierge." };
    return { ok: true, message: q.zone, data: q as unknown as Record<string, unknown> };
  } catch {
    return { ok: false, message: "Delivery could not be checked. Please try again." };
  }
}

type CouponLine = { unit: number; qty: number; custom: boolean; category?: string | null };

/**
 * Whether a coupon may be used now, by this email, on these lines, and what it takes off. The
 * server's own answer: dates, limits, minimum order and scope are all checked here.
 */
async function evaluateCoupon(raw: string, email: string, lines: CouponLine[]): Promise<{ ok: true; code: string; discount: number; summary: string; addon: string | null } | { ok: false; message: string }> {
  const code = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
  if (!code) return { ok: false, message: "Please enter a code." };
  const c = await db.coupon.findUnique({ where: { code } });
  const now = Date.now();
  if (!c || !c.active) return { ok: false, message: "That code is not recognised." };
  if (c.startsAt && c.startsAt.getTime() > now) return { ok: false, message: "That code is not active yet." };
  if (c.endsAt && c.endsAt.getTime() < now) return { ok: false, message: "That code has ended." };
  const live = { couponCode: code, status: { notIn: ["CANCELLED", "REFUNDED"] } };
  if (c.usageLimit && (await db.order.count({ where: live })) >= c.usageLimit) return { ok: false, message: "That code has been fully used." };
  if (email && c.perCustomer && (await db.order.count({ where: { ...live, email } })) >= c.perCustomer) return { ok: false, message: "You have already used this code." };
  if (c.customerId) {
    const owner = await db.customer.findUnique({ where: { id: c.customerId }, select: { email: true } });
    if (!email || owner?.email !== email) return { ok: false, message: "This code belongs to another client: please use the email it was given to." };
  }
  const categoryName = c.categoryId ? (await db.category.findUnique({ where: { id: c.categoryId }, select: { name: true } }))?.name ?? null : null;
  const like = { ...(c as unknown as CouponLike), categoryName };
  const { discount, eligible } = couponDiscount(like, lines, categoryName);
  if (!eligible) return { ok: false, message: c.appliesTo === "CUSTOM" ? "This code is for custom pieces." : "This code does not apply to these pieces." };
  if (c.minOrder && eligible < c.minOrder) return { ok: false, message: `This code needs an order above ₹ ${c.minOrder.toLocaleString("en-IN")}.` };
  return { ok: true, code, discount, summary: couponSummary(like), addon: c.type === "FREE_ADDON" ? c.addon : null };
}

/** The checkout's "Apply": the discount a code gives on the bag, before ordering. */
export async function checkCoupon(input: { code: string; email: string; lines: OrderInput["lines"] }): Promise<Answer> {
  try {
    const catalogue = await loadCatalogue();
    const lines: CouponLine[] = [];
    for (const l of (input.lines ?? []).slice(0, 30)) {
      const p = catalogue.find((x) => x.slug === l.slug);
      if (!p || p.price === null) continue;
      const chosen = checkPicked(p, l.options);
      const unit = unitPrice(p, l.size, chosen.ok ? chosen.picked : undefined) ?? 0;
      lines.push({ unit, qty: Math.max(1, Math.min(10, Math.trunc(Number(l.qty)) || 1)), custom: l.size === CUSTOM_SIZE || Boolean(chosen.ok && chosen.picked), category: p.category });
    }
    const r = await evaluateCoupon(String(input.code ?? ""), clean(input.email, 160).toLowerCase(), lines);
    return r.ok ? { ok: true, message: r.summary, data: { code: r.code, discount: r.discount, addon: r.addon } } : { ok: false, message: r.message };
  } catch {
    return { ok: false, message: "The code could not be checked. Please try again." };
  }
}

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
    const method = ["upi", "card", "netbanking", "cod"].includes(input.method) ? input.method : "upi";
    if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 30) return { ok: false, message: "Your bag is empty." };

    const catalogue = await loadCatalogue();
    const lines: { p: Awaited<ReturnType<typeof loadCatalogue>>[number]; qty: number; size: string; measures?: Measures; options?: Picked; unit: number }[] = [];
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
      // Customisation: only what the piece offers, priced here, never as the page said.
      const chosen = checkPicked(p, l.options);
      if (!chosen.ok) return { ok: false, message: chosen.message };
      const unit = unitPrice(p, l.size, chosen.picked)!;
      lines.push({ p, qty, size: l.size, measures: custom ? l.measures : undefined, options: chosen.picked, unit });
    }

    const subtotal = lines.reduce((n, l) => n + l.unit * l.qty, 0);
    const tax = lines.reduce((n, l) => n + gstIn(l.unit, l.qty), 0);
    // A coupon, checked again here
    let coupon: { code: string; discount: number; addon: string | null } | null = null;
    if (input.coupon?.trim()) {
      const c = await evaluateCoupon(input.coupon, email, lines.map((l) => ({ unit: l.unit, qty: l.qty, custom: Boolean(l.measures || l.options), category: l.p.category })));
      if (!c.ok) return { ok: false, message: c.message, field: "ck-coupon" };
      coupon = c;
    }
    const discount = coupon?.discount ?? 0;
    // Delivery: priced and timed here, from the house's zones (never as the page said)
    const delivery = quote(pincode, lines.map((l) => ({ unit: l.unit, qty: l.qty, madeToOrder: l.p.madeToOrder, leadTimeDays: l.p.leadTimeDays, custom: Boolean(l.measures || l.options), extraDays: l.measures ? l.p.personalise?.sizeExtraDays : 0 })), await zonesNow());
    if (!delivery) return { ok: false, message: "The house does not deliver to this pincode yet. Please write to the concierge.", field: "ck-pincode" };
    const option = delivery.options.find((o) => o.id === input.delivery) ?? delivery.options[0];
    if (method === "cod" && !delivery.cod) return { ok: false, message: "Cash on delivery is not offered for this pincode. Please choose another way to pay." };
    const shippingFee = option.fee;
    const gift = input.gift && typeof input.gift === "object" ? { message: clean(input.gift.message, 300), hidePrices: Boolean(input.gift.hidePrices) } : null;
    // Where they came from: a campaign's link (or an automation's), and the visit (anonymous)
    const campaignCode = /^(AUTO-[A-Z_]+|[A-Z0-9]{4,8}(-[AB])?)$/.test(String(input.campaign ?? "").toUpperCase()) ? String(input.campaign).toUpperCase() : null;
    const visitSession = /^[a-z0-9]{8,40}$/i.test(String(input.session ?? "")) ? String(input.session) : null;
    const wishlist = Array.isArray(input.wishlist) ? input.wishlist.filter((x): x is string => typeof x === "string" && /^[a-z0-9-]{1,120}$/.test(x)).slice(0, 60) : [];
    const addressJson = JSON.stringify({ name, line1: address, city, state, pincode, country: "IN", phone });
    const rows = await db.product.findMany({ where: { slug: { in: lines.map((l) => l.p.slug) } }, include: { variants: true } });

    const order = await db.$transaction(async (tx) => {
      const was = await tx.customer.findUnique({ where: { email }, select: { wishlist: true, marketingConsent: true } });
      const keep = [...new Set([...(was ? (JSON.parse(was.wishlist || "[]") as string[]) : []), ...wishlist])];
      // Consent is only ever given here (ticked by them), never taken away by an unticked box
      const consent = input.consent === true && !was?.marketingConsent ? { marketingConsent: true, consentAt: new Date(), consentSource: "Checkout" } : {};
      const customer = await tx.customer.upsert({
        where: { email },
        update: { name, phone, wishlist: JSON.stringify(keep), ...consent },
        create: { name, email, phone, city, addresses: JSON.stringify([JSON.parse(addressJson)]), wishlist: JSON.stringify(keep), ...consent },
      });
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
          paymentMethod: method === "cod" ? "COD" : method === "upi" ? "UPI" : "RAZORPAY",
          subtotal,
          tax,
          discount,
          couponCode: coupon?.code ?? null,
          campaignCode,
          visitSession,
          shippingFee,
          total: subtotal - discount + shippingFee,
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
                price: l.unit,
                ...(l.measures && { custom: JSON.stringify(l.measures) }),
                ...(l.options && { options: JSON.stringify(describePicked(l.p, l.options)) }),
                // Made to measure or customised: the atelier takes it from here (Custom orders).
                ...((l.measures || l.options) && { stage: "RECEIVED", stageAt: new Date() }),
              };
            }),
          },
          events: { create: [{ kind: "STATUS", message: "Order placed on the shop" }, { kind: "NOTE", message: `${option.name}${shippingFee ? ` (₹ ${shippingFee.toLocaleString("en-IN")})` : " (free)"}: expected ${option.from} to ${option.to}` }, ...(gift ? [{ kind: "NOTE", message: `A gift${gift.hidePrices ? ", no prices on the packing slip" : ""}${gift.message ? `. Card: “${gift.message}”` : ""}` }] : []), ...(coupon ? [{ kind: "NOTE", message: `Coupon ${coupon.code}${coupon.addon ? `: a free ${coupon.addon.toLowerCase()} for the atelier to add` : `: − ₹ ${coupon.discount.toLocaleString("en-IN")}`}` }] : [])] },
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
      // Cash on delivery: the payment the courier will collect, so Payments can follow it
      if (method === "cod") await tx.payment.create({ data: { txnId: `COD-${created.number}`, orderId: created.id, gateway: "COD", method: "cash", amount: created.total, net: created.total, status: "PENDING" } });
      return created;
    });

    const customCount = lines.filter((l) => l.measures || l.options).length;
    await notify("ORDER", `New order ${orderNo(order.number)}`, `${name} · ${money(order.total)}${customCount ? ` · ${customCount} for the atelier` : ""}`, `/admin/orders/${order.id}`);
    if (customCount) await notify("CUSTOM", `Custom pieces: ${orderNo(order.number)}`, `${customCount} ${customCount === 1 ? "piece" : "pieces"} made to measure or customised`, "/admin/custom");
    refreshStorefront();
    // TODO: hand over to Razorpay / Stripe here; the order stays "awaiting payment" until it is paid.
    return { ok: true, message: "Order placed.", data: { number: orderNo(order.number), from: option.from, to: option.to, delivery: option.name } };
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

// ── Online consultations (The Style) ─────────────────────────────────────────

/**
 * Books an online consultation. The slot must be one the house offers and still free; the brief is
 * bounded. The booking waits for the house to confirm it (Admin → Enquiries → Consultations).
 * TODO: take the consultation fee here once a payment gateway and the fee are settled (CLAUDE.md §12).
 */
export async function bookConsultation(form: FormData): Promise<Answer> {
  try {
    const startsAt = clean(form.get("slot"), 40);
    const mode = clean(form.get("mode"), 10);
    const timeZone = indiaZone(clean(form.get("timeZone"), 60) || "Asia/Kolkata");
    const name = clean(form.get("name"), 120);
    const email = clean(form.get("email"), 160).toLowerCase();
    const phone = clean(form.get("phone"), 20);
    const occasion = clean(form.get("occasion"), 60);
    const eventDate = clean(form.get("eventDate"), 10);
    const budget = clean(form.get("budget"), 60);
    const size = clean(form.get("size"), 30);
    const preferences = clean(form.get("preferences"), 2000);
    const references = clean(form.get("references"), 1000);
    const followUpOf = clean(form.get("followUpOf"), 20);

    if (!consultationSlots().includes(startsAt)) return { ok: false, message: "Please choose one of the times shown.", field: "slot" };
    if (!CONSULTATION_MODES.some((m) => m.id === mode)) return { ok: false, message: "Please choose a video or a phone call.", field: "mode" };
    if (!isTimeZone(timeZone)) return { ok: false, message: "That time zone is not one we know.", field: "timeZone" };
    if (!(OCCASIONS as readonly string[]).includes(occasion)) return { ok: false, message: "Please tell us the occasion.", field: "occasion" };
    if (eventDate && !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return { ok: false, message: "That date does not look right.", field: "eventDate" };
    if (budget && !(BUDGETS as readonly string[]).includes(budget)) return { ok: false, message: "Please choose a budget from the list.", field: "budget" };
    if (size && !(SIZES as readonly string[]).includes(size)) return { ok: false, message: "Please choose a size from the list.", field: "size" };
    if (!name) return { ok: false, message: "Please give your name.", field: "name" };
    if (!EMAIL.test(email)) return { ok: false, message: "Please give an email address we can write to.", field: "email" };
    if (mode === "PHONE" && !phone) return { ok: false, message: "Please give the number your stylist should call.", field: "phone" };
    if (phone && !PHONE.test(phone)) return { ok: false, message: "That phone number does not look right.", field: "phone" };

    const at = new Date(startsAt);
    const taken = await db.consultation.count({ where: { startsAt: at, status: { in: ["REQUESTED", "CONFIRMED"] } } });
    if (taken) return { ok: false, message: "That time has just been taken. Please choose another.", field: "slot" };

    const code = randomBytes(6).toString("base64url");
    await db.consultation.create({
      data: {
        code,
        mode,
        startsAt: at,
        minutes: SESSION_MINUTES,
        timeZone,
        name,
        email,
        phone: phone || null,
        occasion,
        eventDate: eventDate || null,
        budget: budget || null,
        size: size || null,
        preferences: preferences || null,
        references: references || null,
        followUpOf: followUpOf || null,
      },
    });
    const when = writeSlot(startsAt, "Asia/Kolkata");
    await notify("ENQUIRY", `Consultation: ${name}`, `${mode === "VIDEO" ? "Video" : "Phone"} · ${when.day}, ${when.time} IST · ${occasion}`, `/admin/enquiries?tab=consultations&open=${code}`);
    return { ok: true, message: "Your consultation is booked.", data: { code } };
  } catch (e) {
    console.error("[shop] consultation", e);
    return { ok: false, message: "Your consultation could not be booked. Please try again in a moment." };
  }
}

// ── A stylist or makeup artist for an event (The Style, Beauty) ─────────────

/**
 * Requests a stylist, a makeup artist, or both, for an occasion in the customer's city. Every choice
 * must be one the page offers; the person asked for must do that work. Nothing is priced here: the
 * house sends a quotation (Admin → Enquiries → Event bookings), shown on the booking's own page.
 */
export async function requestEventBooking(form: FormData): Promise<Answer> {
  try {
    const kind = clean(form.get("kind"), 10) as EventKind;
    const event = clean(form.get("event"), 40);
    const eventDate = clean(form.get("eventDate"), 10);
    const city = clean(form.get("city"), 60).replace(/\s+/g, " ");
    const location = clean(form.get("location"), 10);
    const address = clean(form.get("address"), 300);
    const stylistSlug = clean(form.get("stylist"), 80);
    const artistSlug = clean(form.get("artist"), 80);
    const name = clean(form.get("name"), 120);
    const email = clean(form.get("email"), 160).toLowerCase();
    const phone = clean(form.get("phone"), 20);
    const budget = clean(form.get("budget"), 60);
    const brief = clean(form.get("brief"), 2000);

    if (!(kind in EVENT_KINDS)) return { ok: false, message: "Please choose who you would like to book.", field: "kind" };
    if (!(EVENTS as readonly string[]).includes(event)) return { ok: false, message: "Please choose the occasion.", field: "event" };
    if (!isBookableDate(eventDate)) return { ok: false, message: "Please choose a date from a few days ahead, within the year.", field: "eventDate" };
    if (city.length < 2) return { ok: false, message: "Please tell us the city.", field: "city" };
    if (!LOCATIONS.some((l) => l.id === location)) return { ok: false, message: "Please choose where you would like to be dressed.", field: "location" };
    const people = await getAllProfessionals();
    const stylist = stylistSlug ? people.find((p) => p.slug === stylistSlug && doesStyling(p)) : undefined;
    const artist = artistSlug ? people.find((p) => p.slug === artistSlug && doesMakeup(p)) : undefined;
    if ((stylistSlug && !stylist) || (artistSlug && !artist)) return { ok: false, message: "Please choose from the people shown.", field: "pro" };
    if (budget && !(EVENT_BUDGETS as readonly string[]).includes(budget)) return { ok: false, message: "Please choose a budget from the list.", field: "budget" };
    if (!name) return { ok: false, message: "Please give your name.", field: "name" };
    if (!EMAIL.test(email)) return { ok: false, message: "Please give an email address we can write to.", field: "email" };
    if (!PHONE.test(phone)) return { ok: false, message: "Please give a phone or WhatsApp number, so the house can reach you before the day.", field: "phone" };

    const code = randomBytes(6).toString("base64url");
    await db.eventBooking.create({
      data: {
        code,
        kind,
        event,
        eventDate,
        city,
        location,
        address: address || null,
        stylistSlug: kind !== "MAKEUP" && stylist ? stylist.slug : null,
        artistSlug: kind !== "STYLIST" && artist ? artist.slug : null,
        name,
        email,
        phone,
        budget: budget || null,
        brief: brief || null,
      },
    });
    const who = [stylist?.name, artist?.name].filter(Boolean).join(" & ") || "the house to choose";
    await notify("ENQUIRY", `${EVENT_KINDS[kind].label}: ${name}`, `${event} · ${city} · ${eventDate} · ${who}`, `/admin/enquiries?tab=events&open=${code}`);
    return { ok: true, message: "Your request is with the house.", data: { code } };
  } catch (e) {
    console.error("[shop] event booking", e);
    return { ok: false, message: "Your request could not be sent. Please try again in a moment." };
  }
}

/** The customer accepts the house's quotation, from their booking's page (the code is the key). */
export async function acceptQuotation(form: FormData): Promise<Answer> {
  try {
    const code = clean(form.get("code"), 20);
    const b = await db.eventBooking.findUnique({ where: { code } });
    if (!b) return { ok: false, message: "This booking could not be found." };
    if (b.status !== "QUOTED" || b.quote == null) return { ok: false, message: "There is no quotation waiting to be accepted." };
    await db.eventBooking.update({ where: { code }, data: { status: "ACCEPTED", acceptedAt: new Date() } });
    await notify("ENQUIRY", `Quotation accepted: ${b.name}`, `${b.event} · ${b.city} · ${money(b.quote)}`, `/admin/enquiries?tab=events&open=${code}`);
    refresh();
    return { ok: true, message: "Thank you. The house will send the payment link for the advance, and your date is held." };
  } catch (e) {
    console.error("[shop] accept quotation", e);
    return { ok: false, message: "That did not go through. Please try again in a moment." };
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

// ── Reviews ─────────────────────────────────────────────────────────────────

/** A review written on a piece's page: kept for the house to approve before it is shown. */
export async function submitReview(form: FormData): Promise<Answer> {
  try {
    const slug = clean(form.get("slug"), 120);
    const name = clean(form.get("name"), 80);
    const email = clean(form.get("email"), 160).toLowerCase();
    const rating = Math.round(Number(form.get("rating")));
    const title = clean(form.get("title"), 120);
    const body = clean(form.get("body"), 3000);
    if (!(rating >= 1 && rating <= 5)) return { ok: false, message: "Please choose from one to five stars.", field: "rv-rating" };
    if (!name) return { ok: false, message: "Please give your name.", field: "rv-name" };
    if (!EMAIL.test(email)) return { ok: false, message: "Please give your email (it is never shown).", field: "rv-email" };
    if (body.length < 10) return { ok: false, message: "A few words about the piece, please.", field: "rv-body" };
    const product = await db.product.findUnique({ where: { slug }, select: { id: true, name: true } });
    if (!product) return { ok: false, message: "This piece could not be found." };
    if (await db.review.findFirst({ where: { productId: product.id, customer: { email } } })) return { ok: false, message: "You have already reviewed this piece. Thank you." };
    const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 3);
    const { saveImage } = await import("@/lib/admin/upload");
    const photos: string[] = [];
    for (const file of files) {
      if (file.size > 8 * 1024 * 1024) return { ok: false, message: "Photographs up to 8 MB each, please." };
      photos.push(await saveImage(file));
    }
    const customer = await db.customer.findUnique({ where: { email }, select: { id: true } });
    await db.review.create({ data: { productId: product.id, customerId: customer?.id ?? null, name, rating, title: title || null, body, photos: JSON.stringify(photos) } });
    await notify("REVIEW", `New review: ${"★".repeat(rating)}`, `${name} on ${product.name}`, "/admin/customers?tab=reviews");
    return { ok: true, message: "Thank you. Your review will appear once the house has read it." };
  } catch (e) {
    console.error("[shop] review", e);
    return { ok: false, message: "Your review could not be sent. Please try again." };
  }
}
