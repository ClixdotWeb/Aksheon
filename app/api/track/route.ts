import { db } from "@/lib/db";

// The customizer's steps as visitors reach them, for the funnel in Customization → Insights. Anonymous:
// a random session id made in the browser, the step, and the piece; nothing about the person.

const STEPS = ["VIEW", "CUSTOMISE", "MEASURE", "BAG", "CHECKOUT", "ORDER", "SIZE_OPENED", "SIZE_COMPLETED", "SIZE_ADDED", "TRYON_OPENED", "TRYON_GENERATED", "TRYON_ADDED"] as const;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { session?: unknown; step?: unknown; slug?: unknown };
    const session = typeof body.session === "string" && /^[a-z0-9]{8,40}$/i.test(body.session) ? body.session : null;
    const step = STEPS.find((s) => s === body.step);
    const slug = typeof body.slug === "string" && /^[a-z0-9-]{1,120}$/.test(body.slug) ? body.slug : null;
    if (!session || !step) return new Response(null, { status: 204 });
    // Once per session, step and piece.
    const seen = await db.customizerEvent.findFirst({ where: { session, step, slug }, select: { id: true } });
    if (!seen) await db.customizerEvent.create({ data: { session, step, slug } });
  } catch {
    // Counting must never trouble the shop.
  }
  return new Response(null, { status: 204 });
}
