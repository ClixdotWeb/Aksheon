import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { db, readJson } from "@/lib/db";
import { ROLE_SECTIONS, SECTION_IDS, type Role, type SectionId } from "./constants";
import { openSession, SESSION_COOKIE } from "./session";

export type Admin = { id: string; name: string; email: string; role: Role; sections: SectionId[] };

/** The sections a person may open: the ones chosen for them, or their role's. The Owner opens all. */
export function sectionsFor(role: Role, permissions: string): SectionId[] {
  if (role === "OWNER") return SECTION_IDS;
  const chosen = readJson<string[]>(permissions, []).filter((s): s is SectionId => (SECTION_IDS as string[]).includes(s));
  return chosen.length ? chosen : ROLE_SECTIONS[role];
}

/** Who is signed in to the admin (once per request), or null. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  // Read at request time, always: nothing about the admin is built ahead.
  await connection();
  const id = openSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!id) return null;
  const user = await db.adminUser.findUnique({ where: { id } });
  if (!user || !user.active) return null;
  const role = user.role as Role;
  return { id: user.id, name: user.name, email: user.email, role, sections: sectionsFor(role, user.permissions) };
});

/**
 * The signed-in admin, allowed into this section; otherwise to the sign-in page, or back to the
 * dashboard with a note. Every admin page and every admin action begins with it.
 */
export async function requireAdmin(section?: SectionId): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/sign-in");
  if (section && !admin.sections.includes(section)) redirect(`/admin?denied=${section}`);
  return admin;
}

/** For server actions: the same check, but an error to show rather than a page to leave for. */
export async function adminFor(section: SectionId): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) throw new Error("Your session has ended. Please sign in again.");
  if (!admin.sections.includes(section)) throw new Error("You do not have access to this section.");
  return admin;
}
