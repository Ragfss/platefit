import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";

// DATABASE_FILE points at a persistent volume when hosted; locally it's prisma/dev.db.
export const DB_FILE = process.env.DATABASE_FILE ?? path.join(process.cwd(), "prisma", "dev.db");

function createClient() {
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${DB_FILE}` }) });
}

// Reuse one client across hot reloads in dev.
const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };
export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
