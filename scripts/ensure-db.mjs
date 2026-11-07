// Runs before `npm run dev` and `npm start`: creates and seeds the SQLite DB on first run only.
// When hosted, DATABASE_FILE points at a persistent volume (e.g. /data/platefit.db).
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { execSync } from "node:child_process";

const dbFile = process.env.DATABASE_FILE ?? "prisma/dev.db";

if (!existsSync(dbFile)) {
  console.log(`No database found — creating and seeding ${dbFile} (first run only)…`);
  mkdirSync(dirname(dbFile), { recursive: true });
  execSync("npx prisma db push", { stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
}
