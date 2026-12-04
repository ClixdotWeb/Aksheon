import { readUpload } from "@/lib/admin/upload";

// Photographs uploaded in the admin (lib/admin/upload.ts). Public: they are the shop's own pictures.
export async function GET(_request: Request, ctx: RouteContext<"/media/[...path]">) {
  const { path } = await ctx.params;
  if (!path.every((p) => /^[\w.-]+$/.test(p)) || !path.at(-1)?.endsWith(".webp")) return new Response("Not found", { status: 404 });
  const bytes = await readUpload(path);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" } });
}
