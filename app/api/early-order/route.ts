import { db } from "@/lib/db";
import { notify } from "@/lib/admin/log";
import { getProduct } from "@/lib/commerce";
import { checkEarlyOrder, earlyWindow, type EarlyOrderRequest } from "@/lib/early-order";

// lib/bag is a client module: its "Custom size" is repeated here rather than imported.
const CUSTOM_SIZE = "Custom size";

/**
 * An early order request for a handcrafted-to-order piece. Checked here, never on trust from the page:
 * the piece must take early orders now, the size must be one it is made in, and the date must fall in
 * its window. Nothing is charged: the atelier answers each request.
 *
 * Saved for the house (Admin → Custom orders → Early orders), where the atelier accepts or declines it.
 */
export async function POST(request: Request) {
  let body: Partial<EarlyOrderRequest>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Not JSON" }, { status: 400 });
  }
  const product = body.slug ? await getProduct(body.slug) : null;
  if (!product) return Response.json({ error: "No such piece" }, { status: 404 });
  if (!earlyWindow(product)) return Response.json({ error: "This piece is not taking early orders just now." }, { status: 409 });

  const wrong = checkEarlyOrder(body, product);
  const sizes = [...product.variants.filter((v) => v.available).map((v) => v.size), ...(product.customizable ? [CUSTOM_SIZE] : [])];
  if (body.size && !sizes.includes(body.size)) wrong.size = "Please choose a size.";
  const qty = Number(body.qty ?? 1);
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) wrong.qty = "Please choose a quantity.";
  if (Object.keys(wrong).length) return Response.json({ error: "Please check the form.", fields: wrong }, { status: 400 });

  const row = await db.product.findUnique({ where: { slug: product.slug }, select: { id: true } });
  const saved = await db.earlyOrderRequest.create({
    data: {
      productId: row?.id ?? null,
      slug: product.slug,
      product: product.name,
      size: body.size!,
      qty,
      neededBy: body.neededBy!,
      name: body.name!.trim(),
      phone: body.phone!.trim(),
      email: body.email!.trim().toLowerCase(),
      note: body.note?.trim() || null,
    },
  });
  await notify("CUSTOM", `Early order: ${product.name}`, `${saved.name} · needed by ${saved.neededBy}`, "/admin/custom?tab=early");
  return Response.json({ ok: true, id: saved.id });
}
