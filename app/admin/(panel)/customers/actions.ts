"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db, readJson } from "@/lib/db";
import { RULE_FIELDS, RULE_OPS, RULE_PERIODS, type Rule } from "@/lib/segments";
import { adminFor } from "@/lib/admin/auth";
import { logActivity } from "@/lib/admin/log";
import { refreshStorefront } from "@/lib/admin/storefront";
import { attempt, fail, FormReader, ok } from "@/lib/admin/result";

export async function saveCustomerNotes(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const f = new FormReader(form);
    const id = f.text("id");
    const notes = f.text("notes", { max: 4000 });
    if (f.failed) return f.failure();
    await db.customer.update({ where: { id }, data: { notes: notes || null } });
    await logActivity(admin, "Updated customer notes", "customer", id);
    refresh();
    return ok("Notes saved.");
  });
}

async function setStatus(ids: string[], status: "ACTIVE" | "BLOCKED") {
  return attempt(async () => {
    const admin = await adminFor("customers");
    if (!ids.length) return fail("Nothing selected.");
    const r = await db.customer.updateMany({ where: { id: { in: ids } }, data: { status } });
    await logActivity(admin, status === "BLOCKED" ? "Blocked customers" : "Unblocked customers", "customer", ids.length === 1 ? ids[0] : null, `${r.count}`);
    refresh();
    return ok(status === "BLOCKED" ? `${r.count} blocked: they can no longer order.` : `${r.count} unblocked.`);
  });
}
export async function blockCustomers(form: FormData) {
  return setStatus(form.getAll("ids").map(String), "BLOCKED");
}
export async function unblockCustomers(form: FormData) {
  return setStatus(form.getAll("ids").map(String), "ACTIVE");
}

// ── Tags, segments, messages (one customer or several) ──────────────────────


const idsOf = (form: FormData) => form.getAll("ids").map(String).filter(Boolean);
const event = (customerId: string, kind: string, title: string, by: string, detail?: string | null, href?: string) => db.customerEvent.create({ data: { customerId, kind, title, detail: detail ?? null, href: href ?? null, by } });

export async function tagCustomers(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const ids = idsOf(form);
    const tag = String(form.get("tag") ?? "").trim().slice(0, 40);
    const remove = form.get("remove") === "1";
    if (!ids.length) return fail("Nothing selected.");
    if (!tag) return fail("Write the tag first.", { tag: "Which tag?" });
    for (const c of await db.customer.findMany({ where: { id: { in: ids } }, select: { id: true, tags: true } })) {
      const tags = readJson<string[]>(c.tags, []).filter((t) => t.toLowerCase() !== tag.toLowerCase());
      await db.customer.update({ where: { id: c.id }, data: { tags: JSON.stringify(remove ? tags : [...tags, tag]) } });
    }
    await logActivity(admin, remove ? "Removed tag" : "Tagged customers", "customer", ids.length === 1 ? ids[0] : null, `${tag} · ${ids.length}`);
    refresh();
    return ok(remove ? `“${tag}” removed.` : `Tagged “${tag}”: ${ids.length} ${ids.length === 1 ? "customer" : "customers"}.`);
  });
}

export async function addToSegment(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const ids = idsOf(form);
    const segmentId = String(form.get("segmentId") ?? "");
    const seg = await db.segment.findUnique({ where: { id: segmentId } });
    if (!seg || seg.kind !== "MANUAL") return fail("Choose a hand-picked segment.");
    const members = [...new Set([...readJson<string[]>(seg.members, []), ...ids])];
    await db.segment.update({ where: { id: seg.id }, data: { members: JSON.stringify(members) } });
    await logActivity(admin, "Added to segment", "segment", seg.id, `${ids.length} → ${seg.name}`);
    refresh();
    return ok(`${ids.length} added to ${seg.name}.`);
  });
}

/** Several customers: a draft campaign to them, finished in Marketing. */
export async function messageCustomers(form: FormData) {
  const admin = await adminFor("customers");
  const ids = idsOf(form);
  if (!ids.length) return fail("Nothing selected.");
  const c = await db.campaign.create({ data: { code: code(), name: `Message to ${ids.length} customers`, goal: "SALES", channel: "WHATSAPP", audience: JSON.stringify({ customerIds: ids }), createdBy: admin.name } });
  redirect(`/admin/marketing?tab=campaigns&edit=${c.id}`);
}
const code = () => Math.random().toString(36).slice(2, 8).toUpperCase();

/** Export several customers: to the review page first. */
export async function exportCustomers(form: FormData) {
  await adminFor("customers");
  const ids = idsOf(form);
  if (!ids.length) return fail("Nothing selected.");
  redirect(`/admin/customers/export?ids=${ids.join(",")}`);
}

export async function saveSegment(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const f = new FormReader(form);
    const id = f.optional("id");
    const name = f.text("name", { required: "Name the segment.", max: 80 });
    const kind = f.oneOf("kind", ["RULES", "MANUAL"] as const, "RULES");
    if (f.failed) return f.failure();
    const rules = readJson<Rule[]>(f.text("rules"), []).filter((r) => r.field in RULE_FIELDS && r.op in RULE_OPS && r.period in RULE_PERIODS).slice(0, 8);
    if (kind === "RULES" && !rules.length) return fail("Add at least one condition.");
    const data = { name, kind, rules: JSON.stringify(rules), description: f.optional("description") };
    const seg = id ? await db.segment.update({ where: { id }, data }) : await db.segment.create({ data });
    await logActivity(admin, id ? "Edited segment" : "Created segment", "segment", seg.id, name);
    refresh();
    return ok(id ? "Segment saved." : `${name} created.`, { redirect: `/admin/customers?tab=segments&open=${seg.id}` });
  });
}

export async function deleteSegment(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const seg = await db.segment.findUnique({ where: { id: String(form.get("id")) } });
    if (!seg) return fail("That segment no longer exists.");
    if (seg.builtIn) return fail("The ready-made segments stay.");
    await db.segment.delete({ where: { id: seg.id } });
    await logActivity(admin, "Removed segment", "segment", seg.id, seg.name);
    refresh();
    return ok(`${seg.name} removed.`, { redirect: "/admin/customers?tab=segments" });
  });
}

// ── One customer ────────────────────────────────────────────────────────────

export async function saveCustomerDetails(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const f = new FormReader(form);
    const id = f.text("id");
    const md = (k: string) => {
      const v = f.optional(k);
      return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v.slice(5) : v && /^\d{2}-\d{2}$/.test(v) ? v : null;
    };
    const tags = f.text("tags").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20);
    await db.customer.update({ where: { id }, data: { tags: JSON.stringify([...new Set(tags)]), birthday: md("birthday"), anniversary: md("anniversary"), city: f.optional("city") } });
    await logActivity(admin, "Edited customer", "customer", id);
    refresh();
    return ok("Saved.");
  });
}

export async function saveStyle(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const list = (k: string) => String(form.get(k) ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12);
    const num = (k: string) => Math.max(0, Math.round(Number(String(form.get(k) ?? "").replace(/[^\d]/g, "")))) || null;
    const was = readJson<Record<string, unknown>>((await db.customer.findUnique({ where: { id }, select: { style: true } }))?.style, {});
    await db.customer.update({ where: { id }, data: { style: JSON.stringify({ ...was, colours: list("colours"), fits: list("fits"), occasions: list("occasions"), budgetMin: num("budgetMin"), budgetMax: num("budgetMax") }) } });
    await logActivity(admin, "Edited style profile", "customer", id);
    refresh();
    return ok("Style profile saved.");
  });
}

export async function setConsent(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const on = form.get("on") === "1";
    const source = String(form.get("source") ?? "Told the house").slice(0, 60);
    await db.customer.update({ where: { id }, data: { marketingConsent: on, consentAt: new Date(), consentSource: on ? source : `Withdrawn (${source})` } });
    await event(id, "CONSENT", on ? "Agreed to marketing" : "Withdrew marketing consent", admin.name, source);
    await logActivity(admin, on ? "Recorded consent" : "Withdrew consent", "customer", id, source);
    refresh();
    return ok(on ? "Consent recorded." : "Consent withdrawn: they will not receive campaigns.");
  });
}

export async function addCustomerNote(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const note = String(form.get("note") ?? "").trim().slice(0, 2000);
    if (!note) return fail("Write the note first.", { note: "Write the note first." });
    await event(id, "NOTE", "Note", admin.name, note);
    refresh();
    return ok("Note added.");
  });
}

/** A message sent from the profile (by WhatsApp or email, opened on the page): kept on the timeline. */
export async function logMessage(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const body = String(form.get("body") ?? "").trim().slice(0, 3000);
    const channel = String(form.get("channel") ?? "WhatsApp").slice(0, 20);
    if (!body) return fail("Write the message first.");
    await event(id, "MESSAGE", `Message by ${channel}`, admin.name, body);
    refresh();
    return ok("Kept on their timeline.");
  });
}

/** A coupon for this customer alone. */
export async function giveCoupon(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const f = new FormReader(form);
    const id = f.text("id");
    const type = f.oneOf("type", ["PERCENT", "FLAT", "FREE_ADDON"] as const, "PERCENT");
    const value = f.int("value", { min: 0, max: type === "PERCENT" ? 90 : 1000000 }) ?? 0;
    const days = f.int("days", { min: 1, max: 365 }) ?? 30;
    if (f.failed) return f.failure();
    if (type !== "FREE_ADDON" && !value) return fail("How much off?", { value: "How much off?" });
    const c = await db.customer.findUnique({ where: { id } });
    if (!c) return fail("That customer no longer exists.");
    const codeText = `${c.name.split(" ")[0].toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8)}${Math.floor(100 + Math.random() * 900)}`;
    const addon = type === "FREE_ADDON" ? f.optional("addon") ?? "Hand-embroidered monogram" : null;
    await db.coupon.create({ data: { code: codeText, type, value, addon, perCustomer: 1, usageLimit: 1, endsAt: new Date(Date.now() + days * 86_400_000), owner: c.name, ownerKind: "CUSTOMER", customerId: c.id } });
    const what = type === "PERCENT" ? `${value}% off` : type === "FLAT" ? `₹ ${value.toLocaleString("en-IN")} off` : `a free ${addon?.toLowerCase()}`;
    await event(id, "COUPON", `Given coupon ${codeText}`, admin.name, `${what}, for ${days} days`, "/admin/marketing?tab=coupons");
    await logActivity(admin, "Gave coupon", "customer", id, codeText);
    refresh();
    return ok(`Coupon ${codeText} made: ${what}. Share it with ${c.name.split(" ")[0]}.`);
  });
}

export async function addMeasurement(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const profile = String(form.get("profile") ?? "Self").trim().slice(0, 40) || "Self";
    const cm: Record<string, number> = {};
    for (const k of ["bust", "waist", "hips", "shoulder", "length", "height"]) {
      const v = Number(String(form.get(k) ?? "").replace(",", "."));
      if (v > 0 && v < 260) cm[k] = Math.round(v * 10) / 10;
    }
    if (!Object.keys(cm).length) return fail("Give at least one measure, in cm.");
    await db.measurementRecord.create({ data: { customerId: id, profile, cm: JSON.stringify(cm), fit: String(form.get("fit") ?? "") || null, source: "ADMIN", note: String(form.get("note") ?? "").trim().slice(0, 300) || null } });
    await logActivity(admin, "Recorded measurements", "customer", id, profile);
    refresh();
    return ok(`Measures for ${profile} recorded.`);
  });
}

/** An order made by the house for a customer (taken by phone, or in the atelier): awaiting payment. */
export async function createOrderFor(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const lines = readJson<{ productId: string; size: string; qty: number }[]>(String(form.get("lines") ?? "[]"), []).filter((l) => l.productId && l.qty > 0).slice(0, 20);
    if (!lines.length) return fail("Add at least one piece.");
    const c = await db.customer.findUnique({ where: { id } });
    if (!c) return fail("That customer no longer exists.");
    const products = await db.product.findMany({ where: { id: { in: lines.map((l) => l.productId) } } });
    const items = lines.map((l) => {
      const p = products.find((x) => x.id === l.productId);
      return p && p.price !== null ? { productId: p.id, name: p.name, image: readJson<{ src: string }[]>(p.images, [])[0]?.src ?? null, size: l.size || null, qty: Math.min(10, Math.round(l.qty)), price: p.price } : null;
    });
    if (items.some((x) => !x)) return fail("A piece has no price yet, so it cannot be ordered.");
    const subtotal = items.reduce((n, i) => n + i!.price * i!.qty, 0);
    const address = readJson<Record<string, string>[]>(c.addresses, [])[0] ?? {};
    const last = await db.order.aggregate({ _max: { number: true } });
    const order = await db.order.create({
      data: {
        number: Math.max(10240, last._max.number ?? 0) + 1,
        customerId: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        status: "PENDING",
        paymentStatus: "PENDING",
        paymentMethod: "MANUAL",
        subtotal,
        total: subtotal,
        shippingAddress: JSON.stringify(address),
        billingAddress: JSON.stringify(address),
        pincode: address.pincode ?? null,
        state: address.state ?? null,
        items: { create: items.map((i) => i!) },
        events: { create: [{ kind: "STATUS", message: `Order created by ${admin.name} for the customer`, adminName: admin.name }] },
      },
    });
    await event(c.id, "ORDER_CREATED", `Order #${order.number} created by the house`, admin.name, null, `/admin/orders/${order.id}`);
    await logActivity(admin, "Created order for customer", "order", order.id, `#${order.number}`);
    refresh();
    return ok(`Order #${order.number} created, awaiting payment.`, { redirect: `/admin/orders/${order.id}` });
  });
}

/** Two accounts become one: the kept one takes the other's orders, returns, reviews, tickets and history. */
export async function mergeCustomers(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const keepId = String(form.get("keep"));
    const goneId = String(form.get("gone"));
    if (keepId === goneId) return fail("Choose two different accounts.");
    const [keep, gone] = await Promise.all([db.customer.findUnique({ where: { id: keepId } }), db.customer.findUnique({ where: { id: goneId } })]);
    if (!keep || !gone) return fail("One of these accounts no longer exists.");
    const pick = (k: "name" | "email" | "phone" | "city") => (form.get(k) === "gone" ? gone[k] : keep[k]);
    const tags = [...new Set([...readJson<string[]>(keep.tags, []), ...readJson<string[]>(gone.tags, [])])];
    const addresses = [...readJson<unknown[]>(keep.addresses, []), ...readJson<unknown[]>(gone.addresses, [])];
    const wishlist = [...new Set([...readJson<string[]>(keep.wishlist, []), ...readJson<string[]>(gone.wishlist, [])])];
    await db.$transaction(async (tx) => {
      for (const t of ["order", "returnRequest", "review", "supportTicket", "measurementRecord", "customerEvent"] as const) {
        await (tx[t] as unknown as { updateMany: (a: object) => Promise<unknown> }).updateMany({ where: { customerId: gone.id }, data: { customerId: keep.id } });
      }
      const email = pick("email");
      await tx.customer.delete({ where: { id: gone.id } });
      await tx.customer.update({
        where: { id: keep.id },
        data: {
          name: pick("name") ?? keep.name,
          email: email ?? keep.email,
          phone: pick("phone"),
          city: pick("city"),
          tags: JSON.stringify(tags),
          addresses: JSON.stringify(addresses),
          wishlist: JSON.stringify(wishlist),
          marketingConsent: keep.marketingConsent || gone.marketingConsent,
          notes: [keep.notes, gone.notes].filter(Boolean).join("\n\n") || null,
        },
      });
      await tx.customerEvent.create({ data: { customerId: keep.id, kind: "MERGED", title: `Merged with ${gone.name}'s account`, detail: `${gone.email} · joined ${gone.createdAt.toLocaleDateString("en-IN")}`, by: admin.name } });
    });
    await logActivity(admin, "Merged customers", "customer", keep.id, `${gone.email} → ${keep.email}`);
    refresh();
    return ok("Accounts merged.", { redirect: `/admin/customers/${keep.id}` });
  });
}

/**
 * Erase a customer's personal data (DPDP Act): their account is removed and their orders kept, as the
 * law requires for tax records, with name, email, phone and addresses replaced.
 */
export async function eraseCustomer(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "ERASE") return fail("Type ERASE to confirm.", { confirm: "Type ERASE." });
    const c = await db.customer.findUnique({ where: { id } });
    if (!c) return fail("That customer no longer exists.");
    const blank = JSON.stringify({ name: "Erased customer", line1: "Erased", city: c.city ?? "", state: "", pincode: "", country: "IN" });
    await db.$transaction(async (tx) => {
      await tx.order.updateMany({ where: { customerId: id }, data: { name: "Erased customer", email: `erased-${id}@erased.invalid`, phone: null, shippingAddress: blank, billingAddress: blank, customerId: null } });
      await tx.review.updateMany({ where: { customerId: id }, data: { name: "A client", customerId: null } });
      await tx.supportTicket.updateMany({ where: { customerId: id }, data: { customerId: null } });
      await tx.subscriber.deleteMany({ where: { email: c.email } });
      await tx.enquiry.deleteMany({ where: { email: c.email } });
      await tx.coupon.updateMany({ where: { customerId: id }, data: { customerId: null, owner: null } });
      await tx.customer.delete({ where: { id } });
    });
    await logActivity(admin, "Erased customer data", "customer", id, "DPDP request");
    refresh();
    return ok("Their personal data is erased. Orders stay for the tax records, without their details.", { redirect: "/admin/customers" });
  });
}

// ── Reviews ─────────────────────────────────────────────────────────────────

async function reviewStatus(ids: string[], status: "APPROVED" | "HIDDEN" | "PENDING") {
  return attempt(async () => {
    const admin = await adminFor("customers");
    if (!ids.length) return fail("Nothing selected.");
    const r = await db.review.updateMany({ where: { id: { in: ids } }, data: { status } });
    await logActivity(admin, status === "APPROVED" ? "Approved reviews" : "Hid reviews", "review", ids.length === 1 ? ids[0] : null, `${r.count}`);
    refreshStorefront("reviews");
    refresh();
    return ok(status === "APPROVED" ? `${r.count} approved: shown on the shop.` : status === "HIDDEN" ? `${r.count} hidden.` : "Saved.");
  });
}
export async function approveReviews(form: FormData) {
  return reviewStatus(idsOf(form).length ? idsOf(form) : [String(form.get("id"))], "APPROVED");
}
export async function hideReviews(form: FormData) {
  return reviewStatus(idsOf(form).length ? idsOf(form) : [String(form.get("id"))], "HIDDEN");
}
export async function replyReview(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const reply = String(form.get("reply") ?? "").trim().slice(0, 1500);
    await db.review.update({ where: { id }, data: { reply: reply || null, repliedAt: reply ? new Date() : null } });
    await logActivity(admin, "Replied to review", "review", id);
    refreshStorefront("reviews");
    refresh();
    return ok(reply ? "Reply saved: shown under the review." : "Reply removed.");
  });
}

// ── Support ─────────────────────────────────────────────────────────────────

export async function createTicket(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const f = new FormReader(form);
    const subject = f.text("subject", { required: "What is it about?", max: 160 });
    const body = f.text("body", { required: "What did they say?", max: 4000 });
    if (f.failed) return f.failure();
    const customerId = f.optional("customerId");
    const last = await db.supportTicket.aggregate({ _max: { number: true } });
    const t = await db.supportTicket.create({
      data: {
        number: (last._max.number ?? 1000) + 1,
        customerId,
        orderId: f.optional("orderId"),
        subject,
        channel: f.optional("channel") ?? "Email",
        priority: f.oneOf("priority", ["LOW", "NORMAL", "HIGH"] as const, "NORMAL"),
        assignedTo: f.optional("assignedTo") ?? admin.name,
        messages: { create: [{ sender: "CUSTOMER", body }] },
      },
    });
    await logActivity(admin, "Opened ticket", "ticket", t.id, `#${t.number} ${subject}`);
    refresh();
    return ok(`Ticket #${t.number} opened.`, { redirect: `/admin/customers?tab=support&open=${t.id}` });
  });
}

export async function replyTicket(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const body = String(form.get("body") ?? "").trim().slice(0, 4000);
    const sender = ["CUSTOMER", "STAFF", "NOTE"].find((s) => s === form.get("sender")) ?? "STAFF";
    if (!body) return fail("Write the message first.");
    await db.ticketMessage.create({ data: { ticketId: id, sender, body, by: sender === "CUSTOMER" ? null : admin.name } });
    await db.supportTicket.update({ where: { id }, data: { status: sender === "STAFF" ? "PENDING" : sender === "CUSTOMER" ? "OPEN" : undefined } });
    refresh();
    return ok(sender === "NOTE" ? "Note added." : sender === "STAFF" ? "Reply kept; waiting for the customer." : "Their message is recorded.");
  });
}

export async function updateTicket(form: FormData) {
  return attempt(async () => {
    const admin = await adminFor("customers");
    const id = String(form.get("id"));
    const status = ["OPEN", "PENDING", "RESOLVED", "CLOSED"].find((s) => s === form.get("status"));
    const priority = ["LOW", "NORMAL", "HIGH"].find((s) => s === form.get("priority"));
    const assignedTo = form.has("assignedTo") ? String(form.get("assignedTo")) || null : undefined;
    await db.supportTicket.update({ where: { id }, data: { ...(status && { status }), ...(priority && { priority }), ...(assignedTo !== undefined && { assignedTo }) } });
    await logActivity(admin, "Updated ticket", "ticket", id, [status, priority, assignedTo].filter(Boolean).join(" · "));
    refresh();
    return ok("Saved.");
  });
}
