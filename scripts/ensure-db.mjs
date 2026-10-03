// Runs before `npm run dev`: creates and seeds the SQLite DB on first run only.
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";

if (!existsSync("prisma/dev.db")) {
  console.log("No database found — creating and seeding prisma/dev.db (first run only)…");
  execSync("npx prisma db push", { stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
}
