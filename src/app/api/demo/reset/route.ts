import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Removes orders and voucher redemptions made during the demo; seeded history stays.
// Deleting orders cascades to their scans, matches and points.
export async function POST() {
  const live = await prisma.order.findMany({ where: { source: "LIVE" }, include: { match: true } });
  const binIds = live.flatMap((o) => (o.match ? [o.match.binEventId] : []));
  const [, , vouchers] = await prisma.$transaction([
    prisma.order.deleteMany({ where: { source: "LIVE" } }),
    prisma.binEvent.deleteMany({ where: { id: { in: binIds } } }),
    prisma.pointsEntry.deleteMany({ where: { type: "REDEEM" } }),
  ]);
  return NextResponse.json({ removed: live.length, vouchers: vouchers.count });
}
