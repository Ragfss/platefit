import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Removes orders made during the demo; seeded history stays. Cascades clear scans, matches, points.
export async function POST() {
  const live = await prisma.order.findMany({ where: { source: "LIVE" }, include: { match: true } });
  const binIds = live.flatMap((o) => (o.match ? [o.match.binEventId] : []));
  await prisma.$transaction([
    prisma.order.deleteMany({ where: { source: "LIVE" } }),
    prisma.binEvent.deleteMany({ where: { id: { in: binIds } } }),
  ]);
  return NextResponse.json({ removed: live.length });
}
