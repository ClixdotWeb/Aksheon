"use server";

import { db } from "@/lib/db";
import { CUSTOM_STAGES } from "@/lib/admin/constants";
import { CONSULTATION_MODES, CONSULTATION_STATUS, upcomingSince, writeSlot } from "@/lib/consultation";
import { EVENT_KINDS, EVENT_STATUS, istDate, writeDate } from "@/lib/event-booking";

// What a customer can look up without an account (CLAUDE.md §7: guest checkout): an order, by its
// number and the email it was placed with; their appointments, by the private codes in their links.
// Nothing is listed by email alone, so an address someone else knows opens nothing.

const clean = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

export type OrderStep = { id: string; label: string; done: boolean; at?: string };
export type FoundOrder = {
  number: number;
  placed: string;
  cancelled: boolean;
  steps: OrderStep[];
  total: number;
  shippingFee: number;
  discount: number;
  courier: string | null;
  trackingNumber: string | null;
  trackingStatus: string | null;
  items: { name: string; image: string | null; size: string | null; qty: number; price: number; bespoke: boolean; stage: number; stageAt: string | null }[];
};
type Found<T> = { ok: true; data: T } | { ok: false; message: string };

const day = (d: Date | null | undefined) => (d ? d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long" }) : undefined);
const STAGE_KEYS = Object.keys(CUSTOM_STAGES);

/** An order, by its number (with or without the #) and the email it was placed with. */
export async function findOrder(form: FormData): Promise<Found<FoundOrder>> {
  const number = Number(clean(form.get("number"), 12).replace(/\D/g, ""));
  const email = clean(form.get("email"), 160).toLowerCase();
  if (!number || !email) return { ok: false, message: "Please give the order number and the email you ordered with." };
  try {
    const o = await db.order.findUnique({ where: { number }, include: { items: true } });
    if (!o || o.email.toLowerCase() !== email) return { ok: false, message: "No order matches that number and email. Your order number is in your confirmation, beginning with #." };
    const ful = o.fulfilmentStatus;
    const shipped = ful === "SHIPPED" || ful === "DELIVERED" || !!o.shippedAt;
    const delivered = ful === "DELIVERED" || !!o.deliveredAt;
    const bespoke = o.items.filter((i) => i.custom);
    const stageOf = (s: string | null) => Math.max(0, STAGE_KEYS.indexOf(s ?? "RECEIVED"));
    const confirmed = o.paymentStatus === "PAID" || o.paymentMethod === "COD" || ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"].includes(o.status);
    const steps: OrderStep[] = [
      { id: "placed", label: "Placed", done: true, at: day(o.createdAt) },
      { id: "confirmed", label: "Confirmed", done: confirmed, at: day(o.paidAt) },
      ...(bespoke.length
        ? [
            { id: "atelier", label: "In the atelier", done: shipped || bespoke.every((i) => stageOf(i.stage) >= STAGE_KEYS.indexOf("CUTTING")) },
            { id: "qc", label: "Quality check", done: shipped || bespoke.every((i) => stageOf(i.stage) >= STAGE_KEYS.indexOf("QC")) },
          ]
        : []),
      { id: "shipped", label: "Shipped", done: shipped, at: day(o.shippedAt) },
      { id: "out", label: "Out for delivery", done: delivered || /out for delivery/i.test(o.trackingStatus ?? "") },
      { id: "delivered", label: "Delivered", done: delivered, at: day(o.deliveredAt) },
    ];
    return {
      ok: true,
      data: {
        number: o.number,
        placed: day(o.createdAt)!,
        cancelled: o.status === "CANCELLED" || o.status === "REFUNDED",
        steps,
        total: o.total,
        shippingFee: o.shippingFee,
        discount: o.discount,
        courier: o.courier,
        trackingNumber: o.trackingNumber,
        trackingStatus: o.trackingStatus,
        items: o.items.map((i) => ({ name: i.name, image: i.image, size: i.size, qty: i.qty, price: i.price, bespoke: !!i.custom, stage: stageOf(i.stage), stageAt: day(i.stageAt) ?? null })),
      },
    };
  } catch (e) {
    console.error("[shop] find order", e);
    return { ok: false, message: "Your order could not be looked up just now. Please try again in a moment." };
  }
}

export type FoundBooking = { code: string; href: string; kind: string; title: string; when: string; detail: string; status: string; upcoming: boolean; join?: string };

/** The appointments behind the codes this browser kept (consultations and event bookings). */
export async function findBookings(codes: string[]): Promise<FoundBooking[]> {
  const list = codes.filter((c) => typeof c === "string").map((c) => c.slice(0, 20)).slice(0, 20);
  if (!list.length) return [];
  try {
    const [consultations, events] = await Promise.all([db.consultation.findMany({ where: { code: { in: list } } }), db.eventBooking.findMany({ where: { code: { in: list } } })]);
    const since = upcomingSince();
    const today = istDate(0);
    const out: (FoundBooking & { sort: string })[] = [
      ...consultations.map((c) => {
        const w = writeSlot(c.startsAt.toISOString(), c.timeZone);
        return {
          code: c.code,
          href: `/the-style/consultation/${c.code}`,
          kind: "Online consultation",
          title: c.occasion,
          when: `${w.day}, ${w.time}`,
          detail: CONSULTATION_MODES.find((m) => m.id === c.mode)?.label ?? c.mode,
          status: CONSULTATION_STATUS[c.status as keyof typeof CONSULTATION_STATUS]?.label ?? c.status,
          upcoming: c.startsAt >= since && c.status !== "CANCELLED" && c.status !== "COMPLETED",
          join: c.status === "CONFIRMED" && c.mode === "VIDEO" && c.meetingUrl ? c.meetingUrl : undefined,
          sort: c.startsAt.toISOString(),
        };
      }),
      ...events.map((b) => ({
        code: b.code,
        href: `/the-style/bookings/${b.code}`,
        kind: EVENT_KINDS[b.kind as keyof typeof EVENT_KINDS]?.label ?? b.kind,
        title: b.event,
        when: writeDate(b.eventDate),
        detail: b.city,
        status: EVENT_STATUS[b.status as keyof typeof EVENT_STATUS]?.label ?? b.status,
        upcoming: b.eventDate >= today && b.status !== "CANCELLED" && b.status !== "COMPLETED",
        sort: `${b.eventDate}T12:00:00.000Z`,
      })),
    ];
    return out.sort((a, b) => (a.upcoming === b.upcoming ? (a.upcoming ? a.sort.localeCompare(b.sort) : b.sort.localeCompare(a.sort)) : a.upcoming ? -1 : 1)).map(({ sort, ...b }) => (void sort, b));
  } catch (e) {
    console.error("[shop] find bookings", e);
    return [];
  }
}

/**
 * One appointment, from its link (or the code at its end) and the email it was booked with: for a
 * customer on another device, or who has lost the page.
 */
export async function findBooking(form: FormData): Promise<Found<{ href: string; code: string }>> {
  const raw = clean(form.get("code"), 300);
  const code = (raw.match(/(?:consultation|bookings)\/([\w-]{4,20})/)?.[1] ?? raw).replace(/[^\w-]/g, "").slice(0, 20);
  const email = clean(form.get("email"), 160).toLowerCase();
  if (!code || !email) return { ok: false, message: "Please give the booking link (or its code) and the email you booked with." };
  try {
    const c = await db.consultation.findUnique({ where: { code }, select: { email: true } });
    if (c && c.email.toLowerCase() === email) return { ok: true, data: { code, href: `/the-style/consultation/${code}` } };
    const b = await db.eventBooking.findUnique({ where: { code }, select: { email: true } });
    if (b && b.email.toLowerCase() === email) return { ok: true, data: { code, href: `/the-style/bookings/${code}` } };
    return { ok: false, message: "No booking matches that code and email." };
  } catch (e) {
    console.error("[shop] find booking", e);
    return { ok: false, message: "Your booking could not be looked up just now. Please try again in a moment." };
  }
}
