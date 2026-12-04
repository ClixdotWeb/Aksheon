import { NextResponse, type NextRequest } from "next/server";

// The admin's first gate: no session cookie, no admin page (the sign-in page aside). Only a quick
// look: the cookie is checked properly, and the person's access, on every page and action
// (lib/admin/auth.ts).
export function proxy(request: NextRequest) {
  if (request.cookies.has("aksheon_admin")) return NextResponse.next();
  const url = new URL("/admin/sign-in", request.url);
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== "/admin") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin", "/admin/((?!sign-in).*)"],
};
