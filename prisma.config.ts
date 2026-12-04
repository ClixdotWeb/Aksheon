import { defineConfig } from "prisma/config";

// The house's database (prisma/schema.prisma). DATABASE_URL comes from .env; without one, a SQLite
// file in data/, so a fresh checkout runs with nothing to set up.
process.loadEnvFile?.(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: { url: process.env.DATABASE_URL ?? "file:./data/aksheon.db" },
});
