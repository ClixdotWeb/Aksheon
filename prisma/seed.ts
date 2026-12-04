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

process.loadEnvFile?.(".env");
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
    ["SHIPPED", "DELIVERED"].includes(status) ? "DISPATCHED" : status === "PROCESSING" ? pick(["FABRIC_SOURCED", "EMBROIDERY", "STITCHING", "QUALITY_CHECK"]) : status === "PAID" ? pick(["RECEIVED", "RECEIVED", "DESIGN_APPROVED"]) : "RECEIVED";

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

async function main() {
  await owner();
  await catalogue();
  await settings();
  await shipping();
  await content();
  if (DEMO) await demo();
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
