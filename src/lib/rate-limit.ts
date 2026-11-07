import "server-only";

// In-memory caps on Claude vision calls so a public link can't run up the API bill.
// Fine for a single long-running server; resets when the server restarts.
const PER_IP_PER_HOUR = 10;
const TOTAL_PER_DAY = 200;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const byIp = new Map<string, number[]>();
let daily: number[] = [];

export function allowVisionCall(req: Request): boolean {
  const now = Date.now();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

  daily = daily.filter((t) => now - t < DAY);
  const recent = (byIp.get(ip) ?? []).filter((t) => now - t < HOUR);
  if (daily.length >= TOTAL_PER_DAY || recent.length >= PER_IP_PER_HOUR) return false;

  recent.push(now);
  byIp.set(ip, recent);
  daily.push(now);
  return true;
}
