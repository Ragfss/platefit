import "server-only";
import { DEMO_STUDENT, POINTS_RULES } from "@/config/koufu";
import { prisma } from "./db";

const DAY = 86_400_000;

/** Average % left per dish+portion over the last 4 weeks, keyed "dishSlug:PORTION". */
export async function getTypicalLeftover(stallSlug: string) {
  const since = new Date(Date.now() - 28 * DAY);
  const rows = await prisma.order.findMany({
    where: { stallSlug, createdAt: { gte: since }, match: { isNot: null } },
    select: { dishSlug: true, portion: true, match: { select: { binPercent: true } } },
  });
  const acc: Record<string, { sum: number; n: number }> = {};
  for (const r of rows) {
    const key = `${r.dishSlug}:${r.portion}`;
    acc[key] ??= { sum: 0, n: 0 };
    acc[key].sum += r.match!.binPercent;
    acc[key].n++;
  }
  return Object.fromEntries(
    Object.entries(acc)
      .filter(([, v]) => v.n >= 8)
      .map(([k, v]) => [k, Math.round(v.sum / v.n)]),
  );
}

export async function getStudentPoints(studentId = DEMO_STUDENT.id) {
  const now = Date.now();
  const [entries, myOrders, campusRecent, campusWeek, campusFirstWeek] = await Promise.all([
    prisma.pointsEntry.findMany({ where: { studentId } }),
    prisma.order.findMany({
      where: { studentId, match: { isNot: null } },
      include: { match: true, points: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.match.aggregate({ where: { createdAt: { gte: new Date(now - 28 * DAY) } }, _avg: { binPercent: true } }),
    prisma.match.findMany({
      where: { createdAt: { gte: new Date(now - 7 * DAY) } },
      select: { binPercent: true, wasteGrams: true },
    }),
    prisma.match.aggregate({
      where: { createdAt: { gte: new Date(now - 42 * DAY), lt: new Date(now - 35 * DAY) } },
      _avg: { wasteGrams: true },
    }),
  ]);

  const sum = (type: string) => entries.filter((e) => e.type === type).reduce((s, e) => s + e.points, 0);
  const verified = myOrders.filter((o) => o.match!.verified);
  const campusAvg = campusRecent._avg.binPercent ?? 20;
  // "Food saved" = how much less this student left than the average Koufu plate.
  const savedGrams = verified.reduce(
    (s, o) => s + (Math.max(0, campusAvg - o.match!.binPercent) / 100) * o.servedGrams,
    0,
  );

  const weekScans = campusWeek.length;
  const weekGrams = campusWeek.reduce((s, m) => s + m.wasteGrams, 0);
  const weekFitRate = weekScans
    ? (campusWeek.filter((m) => m.binPercent < POINTS_RULES.fitThresholdPercent).length / weekScans) * 100
    : 0;
  const firstAvg = campusFirstWeek._avg.wasteGrams ?? 0;
  const weekAvg = weekScans ? weekGrams / weekScans : 0;

  return {
    balance: entries.reduce((s, e) => s + e.points, 0),
    scanPts: sum("SCAN"),
    redeemedPts: -sum("REDEEM"),
    fitPts: sum("FIT_BONUS"),
    fitCount: entries.filter((e) => e.type === "FIT_BONUS").length,
    verifiedCount: verified.length,
    history: myOrders.slice(0, 12),
    hasHistory: myOrders.length > 0,
    campusAvg,
    savedGrams,
    week: {
      scans: weekScans,
      fitRate: weekFitRate,
      downPct: firstAvg ? Math.round(((firstAvg - weekAvg) / firstAvg) * 100) : 0,
    },
  };
}
