import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { readResult } from "@/lib/tryon/service";

/** A try-on picture. One made from a shopper's own photograph is shown only to the visitor who made it. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await db.tryOnJob.findUnique({ where: { id }, select: { visitor: true, preset: true, result: true } });
  if (!job?.result) return new Response("Gone", { status: 404 });
  if (!job.preset && (await cookies()).get("aks_tryon")?.value !== job.visitor) return new Response("Not yours", { status: 403 });
  const bytes = await readResult(job.result);
  if (!bytes) return new Response("Gone", { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400", "Content-Disposition": `inline; filename="aksheon-try-on.jpg"` } });
}
