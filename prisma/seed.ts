// Fills the house database: the storefront's products and their categories, the house's settings,
// shipping zones and pages, and one Owner to sign in with. Safe to run again: what exists is kept.
//
//   npm run db:seed        the real things only
//   npm run db:seed:demo   also sample customers, orders (with made-to-measure pieces), payments, returns,
//                          early order requests and messages,
//                          so every admin page has something to show while it is being built
//                          (every sample person has an example.com address)
//
// The first Owner: ADMIN_EMAIL / ADMIN_PASSWORD from .env, or owner@aksheon.local and a password
// made up here and printed once.
import { randomBytes } from "node:crypto";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../lib/generated/prisma/client";
import { hashPassword } from "../lib/admin/password";
import { swarnamayuraProducts } from "../lib/seed/swarnamayura";
import { redBanarasiSaree, worldProducts } from "../lib/seed/worlds";
import type { Product } from "../lib/types";

// On a server there is no .env (its settings come from the environment): carry on without one.
try {
  process.loadEnvFile?.(".env");
} catch {}
const db = new PrismaClient({ adapter: new PrismaLibSql({ url: process.env.DATABASE_URL ?? "file:./data/aksheon.db" }) });
const DEMO = process.argv.includes("--demo");

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// A steady sequence of "random" numbers, so the demo is the same every time.
let seedState = 20261204;
const rand = () => ((seedState = (seedState * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const daysAgo = (d: number, h = between(9, 21)) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(h, between(0, 59), 0, 0);
  return t;
};

const CLOTHING = ["Sarees", "Lehengas", "Blouses", "Gowns", "Dresses", "Co-ords", "Coats", "Jackets", "Knitwear", "Suits", "Sherwanis", "Shirts", "Trousers", "Bodices"];

async function owner() {
  if (await db.adminUser.count()) return;
  const email = process.env.ADMIN_EMAIL ?? "owner@aksheon.local";
  const password = process.env.ADMIN_PASSWORD ?? `${randomBytes(9).toString("base64url")}7a`;
  await db.adminUser.create({ data: { name: "Akshat Nair", email, passwordHash: hashPassword(password), role: "OWNER" } });
  console.log(`\n  Owner created. Sign in at /admin/sign-in\n    email:    ${email}\n    password: ${password}\n  (Change it in Settings → Admin users.)\n`);
}

async function catalogue() {
  const all: Product[] = [redBanarasiSaree, ...swarnamayuraProducts, ...worldProducts.filter((p) => p !== redBanarasiSaree)];

  // Categories: two parents, and each product category beneath one.
  const parents: Record<string, string> = {};
  for (const [i, name] of ["Clothing", "Accessories"].entries()) {
    const c = await db.category.upsert({ where: { slug: slugify(name) }, update: {}, create: { name, slug: slugify(name), sortOrder: i, description: name === "Clothing" ? "Every garment of the house." : "Belts, hats, cuffs and shoes." } });
    parents[name] = c.id;
  }
  const categoryId: Record<string, string> = {};
  const names = [...new Set(all.map((p) => p.category))];
  for (const [i, name] of names.entries()) {
    const c = await db.category.upsert({
      where: { slug: slugify(name) },
      update: {},
      create: { name, slug: slugify(name), parentId: parents[CLOTHING.includes(name) ? "Clothing" : "Accessories"], sortOrder: i },
    });
    categoryId[name] = c.id;
  }

  for (const [i, p] of all.entries()) {
    if (await db.product.findUnique({ where: { id: p.id } })) continue;
    const { images, variants, id, slug, name, description, element, collection, gender, category, price, fabric, technique, care, madeToOrder, leadTimeDays, tags, seoTitle, ...rest } = p;
    const pictures = [images.front, images.back, ...(images.details ?? [])].filter(Boolean);
    const extra = { ...rest, imagesBySize: images.sizes };
    // A product code by position; one added later to a seeded house takes the next free number.
    let n = i + 1;
    const code = () => `AKS-${element.slice(0, 3).toUpperCase()}-${String(n).padStart(3, "0")}`;
    while (await db.product.findUnique({ where: { sku: code() } })) n++;
    const sku = code();
    await db.product.create({
      data: {
        id,
        slug,
        name,
        description,
        element,
        collection,
        gender,
        categoryId: categoryId[category],
        price,
        fabric,
        technique,
        care,
        madeToOrder,
        leadTimeDays,
        seoTitle,
        status: "ACTIVE",
        featured: i < 3,
        isNew: i < 3,
        sku,
        tags: JSON.stringify(tags ?? []),
        images: JSON.stringify(pictures),
        relatedIds: JSON.stringify(p.completeTheLookIds),
        extra: JSON.stringify(extra),
        sortOrder: i,
        variants: {
          create: variants.map((v, j) => ({
            size: v.size,
            color: v.colour,
            sku: `${sku}-${v.size ?? j}`,
            stock: madeToOrder ? 0 : DEMO ? pick([0, 1, 2, 4, 6, 8, 10]) : 5,
            sortOrder: j,
          })),
        },
      },
    });
  }
  console.log(`  ${all.length} products in ${names.length} categories.`);
}

async function settings() {
  const defaults: Record<string, unknown> = {
    store: {
      name: "Akshéon",
      tagline: "The House of Akshat Nair",
      logo: "/assets/logo/logo-wordmark.png",
      favicon: "/favicon.ico",
      email: "",
      phone: "",
      address: "",
      gstin: "",
    },
    tax: { currency: "INR", pricesIncludeTax: true, rates: [{ name: "GST on apparel up to ₹ 2,500", rate: 5 }, { name: "GST on apparel above ₹ 2,500", rate: 18 }] },
    payments: { razorpay: { enabled: true, keyId: "", mode: "test" }, stripe: { enabled: false, publishableKey: "", mode: "test" }, cod: { enabled: true, maxOrder: 50000 } },
    emails: {
      orderPlaced: { subject: "Your order {{order}} is with the atelier", body: "Dear {{name}},\n\nThank you for your order {{order}}. We will write again when it leaves the atelier.\n\nThe House of Akshat Nair" },
      orderShipped: { subject: "Your order {{order}} is on its way", body: "Dear {{name}},\n\nYour order {{order}} has left the atelier with {{courier}}. Follow it here: {{tracking}}\n\nThe House of Akshat Nair" },
      orderDelivered: { subject: "Your order {{order}} has arrived", body: "Dear {{name}},\n\nYour order {{order}} has been delivered. We hope it is everything you hoped for.\n\nThe House of Akshat Nair" },
      refund: { subject: "Your refund for {{order}}", body: "Dear {{name}},\n\nWe have refunded {{amount}} for your order {{order}}. It reaches your account in 5 to 7 working days.\n\nThe House of Akshat Nair" },
    },
    social: { instagram: "", facebook: "", pinterest: "", youtube: "", whatsapp: "" },
    seo: { title: "Akshéon — The House of Akshat Nair", description: "The luxury fashion house of Akshat Nair. Couture, ready-to-wear, bespoke, and private styling.", ogImage: "" },
    maintenance: { enabled: false, message: "The house is being prepared. We open again shortly." },
    returns: { windowDays: 7, nonReturnable: ["Made to order", "Custom size", "Bespoke"], note: "Ready-to-ship pieces, unworn, with tags." },
    inventory: { lowStockThreshold: 3 },
    shipping: { pickup: { name: "Akshéon Atelier", phone: "", address: "", city: "", state: "", pincode: "" }, couriers: { shiprocket: { enabled: false, email: "", token: "" }, delhivery: { enabled: false, token: "" } } },
  };
  for (const [key, value] of Object.entries(defaults)) {
    await db.setting.upsert({ where: { key }, update: {}, create: { key, value: JSON.stringify(value) } });
  }
}

async function shipping() {
  if (await db.shippingZone.count()) return;
  await db.shippingZone.createMany({
    data: [
      { name: "India", type: "COUNTRY", regions: "IN", rateType: "FREE_ABOVE", rate: 0, freeAbove: 0, minDays: 2, maxDays: 5, codEnabled: true, sortOrder: 0 },
      { name: "Metro cities", type: "PINCODE", regions: "11*, 40*, 56*, 60*, 70*, 50*", rateType: "FLAT", rate: 0, minDays: 1, maxDays: 3, codEnabled: true, sortOrder: 1 },
      { name: "International", type: "COUNTRY", regions: "US, GB, AE, SG, CA, AU", rateType: "WEIGHT", rate: 2500, perKg: 1200, minDays: 5, maxDays: 10, codEnabled: false, sortOrder: 2 },
    ],
  });
}

async function content() {
  const pages: [string, string, string][] = [
    ["shipping-returns", "Shipping & Returns", "## Dispatch\nReady-to-ship pieces leave in 2 to 4 working days. Made-to-order pieces take the time shown on the piece.\n\n## Delivery\nFree and insured across India, in 2 to 5 working days.\n\n## Returns\nReady-to-ship pieces can be returned within 7 days, unworn and with tags."],
    ["privacy", "Privacy Policy", "## What we keep\nYour name, contact details, addresses and orders, to make and deliver your pieces.\n\n## What we never do\nSell or share your details with anyone outside the house."],
    ["terms", "Terms of Service", "## Orders\nAn order is confirmed when payment is received.\n\n## Made-to-order pieces\nAre made for you, and are altered rather than returned."],
    ["faq", "Questions", "## How long does a made-to-order piece take?\nThe time is shown on each piece, above the button to buy it.\n\n## Can I ask for it sooner?\nUse \"Request early order\" on the piece; the atelier will tell you within a working day."],
    ["about", "The Maison", "Akshéon is the house of designer Akshat Nair: couture, ready-to-wear, bespoke and private styling, made slowly and by hand."],
  ];
  for (const [i, [slug, title, body]] of pages.entries()) {
    await db.contentEntry.upsert({ where: { kind_slug: { kind: "PAGE", slug } }, update: {}, create: { kind: "PAGE", slug, title, body, status: "PUBLISHED", sortOrder: i } });
  }
  await db.contentEntry.upsert({
    where: { kind_slug: { kind: "ANNOUNCEMENT", slug: "main" } },
    update: {},
    create: { kind: "ANNOUNCEMENT", slug: "main", title: "Complimentary insured delivery across India", link: "/legal/shipping-returns", status: "DRAFT" },
  });
  const banners: [string, string, string][] = [
    ["swarnamayura", "Swarnamayura — The Golden Soul of India", "/elements/couture/collections/swarnamayura"],
    ["the-earth", "The Earth — cloth that begins in the field", "/elements/earth"],
  ];
  for (const [i, [slug, title, link]] of banners.entries()) {
    await db.contentEntry.upsert({ where: { kind_slug: { kind: "BANNER", slug } }, update: {}, create: { kind: "BANNER", slug, title, link, status: "PUBLISHED", sortOrder: i } });
  }
  const footer: [string, string, string][] = [
    ["Client care", "Track an order", "/account/orders"],
    ["Client care", "Shipping & returns", "/legal/shipping-returns"],
    ["Client care", "Privacy", "/legal/privacy"],
    ["Client care", "Terms", "/legal/terms"],
    ["The house", "Journal", "/journal"],
    ["The house", "Ateliers", "/stores"],
    ["The house", "Contact", "/contact"],
  ];
  for (const [i, [column, title, link]] of footer.entries()) {
    await db.contentEntry.upsert({
      where: { kind_slug: { kind: "FOOTER_LINK", slug: slugify(`${column}-${title}`) } },
      update: {},
      create: { kind: "FOOTER_LINK", slug: slugify(`${column}-${title}`), title, link, data: JSON.stringify({ column }), status: "PUBLISHED", sortOrder: i },
    });
  }
}

// ── Demo ─────────────────────────────────────────────────────────────────────
const FIRST = ["Aanya", "Ishaan", "Meera", "Kabir", "Diya", "Arjun", "Saanvi", "Vihaan", "Anika", "Rohan", "Tara", "Nikhil", "Leela", "Dev", "Zoya", "Aditya", "Riya", "Kiran", "Nisha", "Varun", "Ira", "Sameer", "Pooja", "Neel"];
const LAST = ["Menon", "Kapoor", "Iyer", "Shah", "Reddy", "Nair", "Mehta", "Pillai", "Bose", "Rao", "Khanna", "Das", "Sethi", "Varma"];
const CITIES: [string, string, string][] = [
  ["Mumbai", "Maharashtra", "400050"],
  ["Delhi", "Delhi", "110017"],
  ["Bengaluru", "Karnataka", "560038"],
  ["Kochi", "Kerala", "682016"],
  ["Chennai", "Tamil Nadu", "600028"],
  ["Hyderabad", "Telangana", "500034"],
  ["Pune", "Maharashtra", "411001"],
  ["Jaipur", "Rajasthan", "302001"],
  ["Kolkata", "West Bengal", "700019"],
];

async function demo() {
  if (await db.order.count()) return console.log("  Demo data already present.");
  const products = await db.product.findMany({ where: { price: { not: null } }, include: { variants: true } });

  const customers = [];
  for (let i = 0; i < 36; i++) {
    const first = FIRST[i % FIRST.length];
    const last = pick(LAST);
    const [city, state, pincode] = pick(CITIES);
    const address = { name: `${first} ${last}`, line1: `${between(2, 220)}, ${pick(["Marine Drive", "Lodhi Road", "Indiranagar 100 Ft Road", "Panampilly Nagar", "Boat Club Road", "Banjara Hills", "Koregaon Park", "C-Scheme", "Ballygunge Place"])}`, city, state, pincode, country: "IN", phone: `+91 98${between(10000000, 99999999)}` };
    customers.push(
      await db.customer.create({
        data: {
          name: `${first} ${last}`,
          email: `${first}.${last}${i}`.toLowerCase() + "@example.com",
          phone: address.phone,
          addresses: JSON.stringify([address]),
          wishlist: JSON.stringify([pick(products).slug, pick(products).slug]),
          status: i === 7 ? "BLOCKED" : "ACTIVE",
          createdAt: daysAgo(between(20, 240)),
        },
      }),
    );
  }

  // A made-to-measure piece: the customer's own measures, or an atelier fitting.
  const custom = () =>
    rand() < 0.6
      ? { by: "self", unit: "cm", fit: pick(["Regular", "Relaxed", "Close"]), cm: { bust: between(80, 104), waist: between(62, 90), hips: between(88, 112), height: between(152, 178) }, extra: { shoulder: between(34, 42) } }
      : { by: "atelier", unit: "cm", fit: "Regular", cm: {}, fitting: { mode: pick(["video", "person"]), city: pick(["Kochi", "Mumbai", "Bengaluru", "Delhi"]), day: new Date(Date.now() + between(-10, 12) * 86_400_000).toISOString().slice(0, 10), time: pick(["Morning", "Afternoon", "Evening"]) } };
  const stageFor = (status: string) =>
    ["SHIPPED", "DELIVERED"].includes(status) ? "SHIPPED" : status === "PROCESSING" ? pick(["CUTTING", "STITCHING", "STITCHING", "QC"]) : status === "PAID" ? pick(["RECEIVED", "RECEIVED", "DESIGN_REVIEW"]) : "RECEIVED";

  let number = 10241;
  const statuses = ["DELIVERED", "DELIVERED", "DELIVERED", "SHIPPED", "PROCESSING", "PAID", "PAID", "PENDING", "CANCELLED", "REFUNDED"];
  for (let i = 0; i < 110; i++) {
    const customer = pick(customers);
    const address = JSON.parse(customer.addresses)[0];
    const day = Math.floor(Math.pow(rand(), 1.6) * 60);
    const created = daysAgo(day);
    const status = day < 2 ? pick(["PAID", "PAID", "PENDING", "PROCESSING"]) : day < 6 ? pick(["PAID", "PROCESSING", "SHIPPED", "SHIPPED", "DELIVERED"]) : pick(statuses);
    const lines = Array.from({ length: between(1, 3) }, () => {
      const p = pick(products);
      const v = pick(p.variants);
      const img = JSON.parse(p.images)[0];
      const made = rand() < 0.35 && JSON.parse(p.extra).customizable !== false;
      return { productId: p.id, name: p.name, image: img?.src ?? null, size: made ? "Custom size" : (v?.size ?? null), qty: rand() < 0.85 ? 1 : 2, price: p.price!, ...(made && { custom: JSON.stringify(custom()), stage: stageFor(status), stageAt: created }) };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const discount = 0;
    const total = subtotal;
    const tax = Math.round(total - total / 1.12);
    const method = pick(["RAZORPAY", "RAZORPAY", "RAZORPAY", "UPI", "STRIPE", "COD"]);
    const paid = !["PENDING", "CANCELLED"].includes(status) || (status === "CANCELLED" && rand() < 0.3);
    const shipped = ["SHIPPED", "DELIVERED"].includes(status);
    const delivered = status === "DELIVERED";
    const paymentStatus = status === "REFUNDED" ? "REFUNDED" : status === "PENDING" ? "PENDING" : status === "CANCELLED" ? (paid ? "REFUNDED" : "FAILED") : "PAID";
    const courier = shipped ? pick(["Delhivery", "Blue Dart", "Shiprocket"]) : null;
    const order = await db.order.create({
      data: {
        number: number++,
        customerId: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        status,
        paymentStatus,
        fulfilmentStatus: delivered ? "DELIVERED" : shipped ? "SHIPPED" : status === "PROCESSING" ? "PACKED" : "UNFULFILLED",
        paymentMethod: method,
        subtotal,
        discount,
        tax,
        total,
        refunded: status === "REFUNDED" || paymentStatus === "REFUNDED" ? total : 0,
        shippingAddress: JSON.stringify(address),
        billingAddress: JSON.stringify(address),
        pincode: address.pincode,
        state: address.state,
        courier,
        trackingNumber: courier ? `${courier.slice(0, 2).toUpperCase()}${between(100000000, 999999999)}` : null,
        trackingStatus: delivered ? "Delivered" : shipped ? pick(["In transit", "Out for delivery", "Picked up"]) : null,
        createdAt: created,
        paidAt: paid ? created : null,
        shippedAt: shipped ? new Date(created.getTime() + 3 * 86_400_000) : null,
        deliveredAt: delivered ? new Date(created.getTime() + 6 * 86_400_000) : null,
        items: { create: lines },
        events: {
          create: [
            { kind: "STATUS", message: "Order placed", createdAt: created },
            ...(paid ? [{ kind: "PAYMENT", message: `Payment received by ${method === "COD" ? "cash on delivery" : method.toLowerCase()}`, createdAt: created }] : []),
            ...(shipped ? [{ kind: "TRACKING", message: `Shipped with ${courier}`, createdAt: new Date(created.getTime() + 3 * 86_400_000) }] : []),
            ...(delivered ? [{ kind: "STATUS", message: "Delivered", createdAt: new Date(created.getTime() + 6 * 86_400_000) }] : []),
          ],
        },
      },
    });
    const gateway = method === "STRIPE" ? "STRIPE" : method === "COD" ? "COD" : "RAZORPAY";
    if (status !== "PENDING" || rand() < 0.5) {
      const ok = paymentStatus !== "FAILED" && status !== "PENDING";
      const fee = gateway === "COD" ? 0 : Math.round(total * (gateway === "STRIPE" ? 0.034 : 0.02));
      await db.payment.create({
        data: {
          txnId: `${gateway === "RAZORPAY" ? "pay_" : gateway === "STRIPE" ? "pi_" : "cod_"}${randomBytes(7).toString("hex")}`,
          orderId: order.id,
          gateway,
          method: gateway === "COD" ? "cash" : pick(["card", "upi", "netbanking"]),
          amount: total,
          fee: ok ? fee : 0,
          net: ok ? total - fee : 0,
          status: paymentStatus === "REFUNDED" ? "REFUNDED" : ok ? "SUCCESS" : status === "PENDING" ? "PENDING" : "FAILED",
          codCollected: gateway === "COD" && delivered,
          createdAt: created,
        },
      });
    }
    if (delivered && rand() < 0.14) {
      const item = await db.orderItem.findFirst({ where: { orderId: order.id } });
      await db.returnRequest.create({
        data: {
          code: `RT-${String(number).slice(-4)}${between(10, 99)}`,
          orderId: order.id,
          orderItemId: item?.id,
          customerId: customer.id,
          type: rand() < 0.5 ? "EXCHANGE" : "RETURN",
          reason: pick(["Size too small", "Size too large", "Colour differs from the photograph", "Changed my mind", "Arrived damaged"]),
          details: "Unworn, tags on.",
          status: pick(["REQUESTED", "REQUESTED", "APPROVED", "PICKED_UP", "REFUNDED", "REJECTED"]),
          createdAt: new Date(created.getTime() + 8 * 86_400_000),
        },
      });
    }
  }

  // Settlements: the gateway's payouts of everything a few days old.
  const settleable = await db.payment.findMany({ where: { status: "SUCCESS", gateway: { not: "COD" }, createdAt: { lt: daysAgo(3) } }, orderBy: { createdAt: "asc" } });
  for (let w = 0; w < settleable.length; w += 12) {
    const batch = settleable.slice(w, w + 12);
    const s = await db.settlement.create({
      data: { gateway: "RAZORPAY", reference: `setl_${randomBytes(6).toString("hex")}`, amount: batch.reduce((a, p) => a + p.net, 0), status: "SETTLED", settledAt: new Date(batch[batch.length - 1].createdAt.getTime() + 2 * 86_400_000) },
    });
    await db.payment.updateMany({ where: { id: { in: batch.map((p) => p.id) } }, data: { settlementId: s.id } });
  }

  const enquiries = [
    ["custom-fit", "Kochi", "Bridal appointment", "I would like to see the Swarnamayura saree in person and be measured before my wedding in February."],
    ["custom-fit", "Mumbai", "A longer sleeve", "Can the ruffle blouse be made with a longer sleeve, to my measures?"],
    ["styling", "Bengaluru", "Styling for a reception", "I need a look for my brother's reception, and something for the mehendi."],
    ["makeup", "Delhi", "Bridal makeup", "Bridal makeup for two days, with a trial."],
    ["piece", "Pune", "Size question", "I am between S and M for the khadi co-ord set."],
    ["other", "Mumbai", "Press request", "We are writing about Indian couture houses for our spring issue."],
  ];
  for (const [i, [about, city, subject, message]] of enquiries.entries()) {
    const c = customers[i * 3];
    await db.enquiry.create({
      data: { about, city, preferredDate: new Date(Date.now() + between(5, 30) * 86_400_000).toISOString().slice(0, 10), name: c.name, email: c.email, phone: c.phone, subject, message, status: pick(["NEW", "NEW", "READ", "REPLIED", "CLOSED"]), createdAt: daysAgo(between(0, 12)) },
    });
  }
  const khadi = await db.product.findMany({ where: { madeToOrder: true }, take: 4 });
  for (const [i, p] of khadi.entries()) {
    const c = customers[i * 5 + 1];
    await db.earlyOrderRequest.create({
      data: { productId: p.id, slug: p.slug, product: p.name, size: pick(["S", "M", "L", "Custom size"]), qty: 1, neededBy: new Date(Date.now() + between(8, 13) * 86_400_000).toISOString().slice(0, 10), name: c.name, phone: c.phone ?? "", email: c.email, note: pick(["For a wedding in the family", "A gift", "Travelling abroad", ""]) || null, status: i === 3 ? "ACCEPTED" : "REQUESTED", createdAt: daysAgo(between(0, 3)) },
    });
  }
  for (let i = 0; i < 64; i++) {
    await db.subscriber.create({ data: { email: `reader${i + 1}@example.com`, source: pick(["footer", "footer", "checkout", "journal"]), createdAt: daysAgo(between(0, 90)) } });
  }

  const soldOut = await db.variant.findMany({ where: { stock: 0, product: { madeToOrder: false } }, include: { product: true }, take: 4 });
  for (const v of soldOut) await db.restockRequest.create({ data: { productId: v.productId, size: v.size, email: `${pick(FIRST).toLowerCase()}${between(1, 99)}@example.com` } });
  const variants = await db.variant.findMany({ where: { product: { madeToOrder: false } }, take: 10 });
  for (const v of variants) {
    await db.stockMovement.create({ data: { productId: v.productId, variantId: v.id, change: between(2, 6), stockAfter: v.stock, reason: "RESTOCK", note: "Opening stock from the atelier", adminName: "Akshat Nair", createdAt: daysAgo(between(5, 30)) } });
  }

  const recent = await db.order.findMany({ orderBy: { createdAt: "desc" }, take: 3 });
  await db.notification.createMany({
    data: [
      ...recent.map((o) => ({ kind: "ORDER", title: `New order #${o.number}`, body: `${o.name} · ₹ ${o.total.toLocaleString("en-IN")}`, href: `/admin/orders/${o.id}`, createdAt: o.createdAt })),
      { kind: "RETURN", title: "Return requested", body: "A customer asked to exchange a size.", href: "/admin/returns" },
      { kind: "ENQUIRY", title: "New enquiry", body: "Bridal appointment in Kochi", href: "/admin/enquiries" },
      { kind: "CUSTOM", title: "Early order requested", body: "A made-to-order piece wanted sooner", href: "/admin/custom?tab=early" },
    ],
  });
  console.log("  Demo data added (example.com customers, 110 orders).");
}

/**
 * The atelier for the demo: tailors, materials (one fabric run short, to show an option hiding itself),
 * pieces in work assigned with due dates. Also on its own: `tsx prisma/seed.ts --atelier`.
 */
async function demoAtelier() {
  if ((await db.tailor.count()) > 0) return console.log("  The atelier already has its people: left as it is.");
  const people = await Promise.all(
    [
      { name: "Ramesh Kumar", role: "Tailor", skills: "Sherwanis, bandhgalas", capacity: 10, phone: "+91 98470 11223" },
      { name: "Fathima Beevi", role: "Tailor", skills: "Blouses, lehengas", capacity: 8, phone: "+91 98460 33445" },
      { name: "Suresh Nair", role: "Embroiderer", skills: "Zardozi, peacock motifs", capacity: 5, phone: "+91 98950 55667" },
      { name: "Kochi Weaves Studio", role: "Vendor", skills: "Kasavu, handloom finishing", capacity: 8, phone: "+91 48423 77889" },
    ].map((data) => db.tailor.create({ data })),
  );
  const mats = [
    { kind: "FABRIC", name: "Raw silk, ivory", unit: "m", stock: 46, lowAt: 10, costPerUnit: 1100, supplier: "Kanchipuram Silks" },
    { kind: "FABRIC", name: "Pure linen", unit: "m", stock: 7, lowAt: 8, costPerUnit: 450, supplier: "Linen Club" },
    { kind: "FABRIC", name: "Velvet, maroon", unit: "m", stock: 0.5, lowAt: 6, costPerUnit: 1450, supplier: "Surat Velvets" },
    { kind: "FABRIC", name: "Banarasi brocade", unit: "m", stock: 18, lowAt: 6, costPerUnit: 2200, supplier: "Varanasi Looms" },
    { kind: "BUTTON", name: "Horn buttons", unit: "pcs", stock: 240, lowAt: 60, costPerUnit: 18 },
    { kind: "THREAD", name: "Gold zari thread", unit: "spools", stock: 6, lowAt: 10, costPerUnit: 380 },
    { kind: "TRIM", name: "Gold tassels", unit: "pcs", stock: 85, lowAt: 30, costPerUnit: 45 },
  ];
  const made = new Map<string, string>();
  for (const m of mats) made.set(m.name, (await db.rawMaterial.create({ data: m })).id);
  // Fabrics in the library drawn from these materials
  const link = async (option: string, material: string, usesQty: number) => {
    const o = await db.customOption.findFirst({ where: { name: option } });
    if (o) await db.customOption.update({ where: { id: o.id }, data: { materialId: made.get(material), usesQty } });
  };
  await link("Raw silk", "Raw silk, ivory", 3);
  await link("Pure linen", "Pure linen", 2.5);
  await link("Velvet", "Velvet, maroon", 2.5);
  await link("Banarasi brocade", "Banarasi brocade", 3);
  // Pieces in work: someone to make them, and a date
  const items = await db.orderItem.findMany({ where: { stage: { notIn: ["SHIPPED"], not: null } }, orderBy: { id: "asc" } });
  for (const [i, it] of items.entries()) {
    if (i % 5 === 4) continue; // a few left for the atelier to assign
    const due = new Date(Date.now() + (between(-4, 16) * 86_400_000));
    await db.orderItem.update({ where: { id: it.id }, data: { tailorId: people[i % people.length].id, dueDate: due } });
  }
  console.log(`  Atelier added: ${people.length} people, ${mats.length} materials, ${items.length} pieces given dates.`);
}

/**
 * Customers and marketing for the demo (example.com customers only): consent, tags and birthdays,
 * reviews (two waiting), support tickets, coupons with an influencer's code, and one sent campaign
 * whose orders show in Results. Also on its own: `tsx prisma/seed.ts --marketing`.
 */
async function demoMarketing() {
  if ((await db.coupon.count()) > 0) return console.log("  Marketing already has coupons: left as it is.");
  const customers = await db.customer.findMany({ where: { email: { endsWith: "@example.com" } }, include: { orders: { select: { id: true, total: true, createdAt: true, paymentStatus: true } } } });
  for (const [i, c] of customers.entries()) {
    const spent = c.orders.filter((o) => o.paymentStatus === "PAID").reduce((n, o) => n + o.total, 0);
    const tags = [...(spent >= 300000 ? ["VIP"] : []), ...(i % 4 === 0 ? ["Prefers WhatsApp"] : []), ...(i % 7 === 3 ? ["Bridal 2027"] : [])];
    await db.customer.update({
      where: { id: c.id },
      data: { tags: JSON.stringify(tags), ...(i % 5 !== 2 && { marketingConsent: true, consentAt: c.createdAt, consentSource: "Checkout (demo)" }), ...(i % 3 === 0 && { birthday: `${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}` }) },
    });
  }
  const products = await db.product.findMany({ where: { status: "ACTIVE", price: { not: null } }, take: 6, orderBy: { sortOrder: "asc" } });
  const pics = (p: (typeof products)[number]) => (JSON.parse(p.images) as { src: string }[]).map((x) => x.src);
  const reviews = [
    { rating: 5, title: "Made exactly for me", body: "The fitting was patient and precise. It sits beautifully and the embroidery is even finer in person.", status: "APPROVED", reply: "Thank you — it was a joy to make." },
    { rating: 5, title: "Worth the wait", body: "Three weeks felt long, but every stitch shows the care. Wore it to my cousin's wedding.", status: "APPROVED" },
    { rating: 4, title: "Lovely fabric", body: "Beautiful silk. The sleeves ran a little long; the atelier altered them within days.", status: "APPROVED" },
    { rating: 5, title: "Photos from the evening", body: "Sharing a photograph from the sangeet. Everyone asked where it was from.", status: "PENDING", photos: true },
    { rating: 3, title: "Colour slightly different", body: "The maroon is deeper than on my screen. Still lovely, but worth knowing.", status: "PENDING" },
  ];
  for (const [i, rv] of reviews.entries()) {
    const p = products[i % products.length];
    const c = customers[(i * 3) % customers.length];
    await db.review.create({ data: { productId: p.id, customerId: c?.id, name: c?.name ?? "A client", rating: rv.rating, title: rv.title, body: rv.body, status: rv.status, reply: rv.reply ?? null, repliedAt: rv.reply ? new Date() : null, photos: JSON.stringify(rv.photos ? pics(p).slice(0, 2) : []) } });
  }
  const t = [
    { subject: "Blouse tight at the shoulders", channel: "WhatsApp", priority: "HIGH", status: "OPEN", body: "The blouse is lovely but a little tight across the shoulders. Can it be let out before Saturday?" },
    { subject: "When will my sherwani ship?", channel: "Email", priority: "NORMAL", status: "PENDING", body: "Could you tell me when my sherwani will be ready? The wedding is on the 20th." },
    { subject: "Invoice with GST number", channel: "Email", priority: "LOW", status: "RESOLVED", body: "Please send an invoice with our company's GST number." },
  ];
  for (const [i, x] of t.entries()) {
    const c = customers[(i * 5 + 1) % customers.length];
    await db.supportTicket.create({ data: { number: 1001 + i, customerId: c?.id, subject: x.subject, channel: x.channel, priority: x.priority, status: x.status, assignedTo: "Akshat Nair", messages: { create: [{ sender: "CUSTOMER", body: x.body }, ...(x.status !== "OPEN" ? [{ sender: "STAFF", body: "Thank you for writing. We are on it and will come back to you today.", by: "Akshat Nair" }] : [])] } } });
  }
  const end = new Date("2026-12-31T23:59:00+05:30");
  await db.coupon.createMany({
    data: [
      { code: "FESTIVE10", type: "PERCENT", value: 10, appliesTo: "CUSTOM", minOrder: 20000, perCustomer: 1, endsAt: end, note: "Festive season, custom pieces" },
      { code: "MONOGRAM", type: "FREE_ADDON", value: 0, addon: "Hand-embroidered monogram", appliesTo: "ALL", minOrder: 50000, endsAt: end },
      { code: "RIYA15", type: "PERCENT", value: 15, appliesTo: "ALL", perCustomer: 1, owner: "Riya Mehra (@riyawears)", ownerKind: "INFLUENCER" },
    ],
  });
  const campaign = await db.campaign.create({ data: { code: "DWL26P", name: "Diwali private preview", goal: "FESTIVAL", channel: "WHATSAPP", audience: JSON.stringify({ everyone: true }), message: JSON.stringify({ body: "Dear {first}, the festive collection opens to you first. Reserve your fitting: {link}" }), status: "SENT", sentAt: new Date("2026-10-18T10:00:00+05:30"), reach: customers.length, spend: 4000, createdBy: "Akshat Nair" } });
  const paid = customers.flatMap((c) => c.orders.filter((o) => o.paymentStatus === "PAID")).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  for (const o of paid.slice(0, 6)) await db.order.update({ where: { id: o.id }, data: { campaignCode: campaign.code } });
  for (const o of paid.slice(6, 9)) await db.order.update({ where: { id: o.id }, data: { couponCode: "RIYA15", discount: Math.round(o.total * 0.15) } });
  await db.campaignSend.createMany({ data: customers.map((c) => ({ campaignId: campaign.id, customerId: c.id, status: "SENT" })) });
  console.log(`  Marketing added: ${customers.length} customers tagged, ${reviews.length} reviews, ${t.length} tickets, 3 coupons, 1 campaign.`);
}

async function main() {
  if (process.argv.includes("--marketing")) return demoMarketing();
  if (process.argv.includes("--atelier")) return demoAtelier();
  await owner();
  await catalogue();
  await settings();
  await shipping();
  await content();
  if (DEMO) {
    await demo();
    await demoAtelier();
    await demoMarketing();
  }
}

main()
  .then(async () => {
    await db.$disconnect();
    process.exit(0);
  })
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
