// Sets the Owner's sign-in, for when the first password is lost. Run on the server (Coolify → Terminal):
//
//   npx tsx scripts/set-owner-password.ts you@example.com "a-new-password"
//
// Changes the first Owner's email and password (or creates the Owner if there is none).
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../lib/generated/prisma/client";
import { hashPassword } from "../lib/admin/password";

try {
  process.loadEnvFile?.(".env");
} catch {}

const [email, password] = process.argv.slice(2);
if (!email?.includes("@") || !password || password.length < 10) {
  console.error('Usage: npx tsx scripts/set-owner-password.ts you@example.com "a-new-password"  (10 characters or more)');
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaLibSql({ url: process.env.DATABASE_URL ?? "file:./data/aksheon.db" }) });
async function main() {
  const owner = await db.adminUser.findFirst({ where: { role: "OWNER" }, orderBy: { createdAt: "asc" } });
  const passwordHash = hashPassword(password);
  if (owner) await db.adminUser.update({ where: { id: owner.id }, data: { email: email.toLowerCase(), passwordHash } });
  else await db.adminUser.create({ data: { name: "Akshat Nair", email: email.toLowerCase(), passwordHash, role: "OWNER" } });
  console.log(`Owner sign-in set: ${email.toLowerCase()} — sign in at /admin/sign-in`);
}
main().finally(() => db.$disconnect());
