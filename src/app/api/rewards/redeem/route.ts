import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_STUDENT, REWARDS } from "@/config/koufu";
import { prisma } from "@/lib/db";
import { voucherCode } from "@/lib/rewards";

const Body = z.object({ rewardId: z.string() });

// Simulated redemption: deducts points and returns a voucher code. Nothing is sent to the stall.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const reward = parsed.success ? REWARDS.find((r) => r.id === parsed.data.rewardId) : undefined;
  if (!reward) return NextResponse.json({ error: "Unknown reward" }, { status: 404 });

  const result = await prisma.$transaction(async (tx) => {
    const { _sum } = await tx.pointsEntry.aggregate({ where: { studentId: DEMO_STUDENT.id }, _sum: { points: true } });
    const balance = _sum.points ?? 0;
    if (balance < reward.cost) return { error: `You need ${reward.cost - balance} more points.`, balance };
    const entry = await tx.pointsEntry.create({
      data: { studentId: DEMO_STUDENT.id, type: "REDEEM", points: -reward.cost, rewardId: reward.id },
    });
    return { code: voucherCode(entry.id), balance: balance - reward.cost };
  });

  if ("error" in result) return NextResponse.json(result, { status: 409 });
  return NextResponse.json(result);
}
