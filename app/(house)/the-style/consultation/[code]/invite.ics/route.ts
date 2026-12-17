import { db } from "@/lib/db";
import { icsFor } from "@/lib/consultation";

// The consultation's calendar invitation (.ics), for any calendar app.
export async function GET(request: Request, { params }: RouteContext<"/the-style/consultation/[code]/invite.ics">) {
  const { code } = await params;
  const c = await db.consultation.findUnique({ where: { code: code.slice(0, 20) } });
  if (!c || c.status === "CANCELLED") return new Response("Not found", { status: 404 });
  const page = new URL(`/the-style/consultation/${c.code}`, request.url).toString();
  return new Response(icsFor(c, page), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="aksheon-consultation.ics"`,
      "Cache-Control": "private, no-store",
    },
  });
}
