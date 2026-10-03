import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { BinFlow, type MatchResult } from "@/components/student/bin-flow";
import { OrderSteps } from "@/components/student/order-steps";
import { BINS } from "@/config/koufu";
import { prisma } from "@/lib/db";

export default async function BinPage({ params }: PageProps<"/orders/[id]/bin">) {
  const { id } = await params;
  await connection();
  const order = await prisma.order.findUnique({
    where: { id },
    include: { scan: true, match: { include: { binEvent: true } }, points: true },
  });
  if (!order) notFound();
  if (!order.scan) redirect(`/orders/${id}/photo`);

  const existing: MatchResult | null = order.match
    ? {
        binId: order.match.binEvent.binId,
        binLabel: BINS.find((b) => b.id === order.match!.binEvent.binId)?.label ?? "",
        weightGrams: order.match.wasteGrams,
        photoPercent: order.match.photoPercent,
        binPercent: order.match.binPercent,
        discrepancy: order.match.discrepancy,
        verified: order.match.verified,
        points: order.points.map((p) => ({ type: p.type, points: p.points })),
      }
    : null;

  return (
    <div className="flex flex-1 flex-col">
      <OrderSteps current={existing ? 3 : 2} />
      <div className="flex flex-1 flex-col px-4 py-4">
        <BinFlow orderId={id} existing={existing} />
      </div>
    </div>
  );
}
