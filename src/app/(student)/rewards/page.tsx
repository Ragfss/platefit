import type { Metadata } from "next";
import { connection } from "next/server";
import { RewardsList, type Voucher } from "@/components/student/rewards-list";
import { DEMO_STUDENT, REWARDS, getStall } from "@/config/koufu";
import { prisma } from "@/lib/db";
import { voucherCode } from "@/lib/rewards";

export const metadata: Metadata = { title: "Rewards · PlateFit" };

export default async function RewardsPage() {
  await connection();
  const [{ _sum }, redeemed] = await Promise.all([
    prisma.pointsEntry.aggregate({ where: { studentId: DEMO_STUDENT.id }, _sum: { points: true } }),
    prisma.pointsEntry.findMany({
      where: { studentId: DEMO_STUDENT.id, type: "REDEEM" },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  const rewards = REWARDS.map((r) => ({ ...r, stallName: getStall(r.stallSlug)?.name ?? "" }));
  const vouchers: Voucher[] = redeemed.flatMap((e) => {
    const r = REWARDS.find((x) => x.id === e.rewardId);
    return r
      ? [{ id: e.id, code: voucherCode(e.id), title: r.title, emoji: r.emoji, detail: r.detail, at: e.createdAt.toISOString() }]
      : [];
  });

  return <RewardsList balance={_sum.points ?? 0} rewards={rewards} vouchers={vouchers} />;
}
