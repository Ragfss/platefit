import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ChevronLeft } from "lucide-react";
import { OrderSteps } from "@/components/student/order-steps";
import { PhotoFlow, type ScanResult } from "@/components/student/photo-flow";
import { getDish } from "@/config/koufu";
import { prisma } from "@/lib/db";

export default async function PhotoPage({ params }: PageProps<"/orders/[id]/photo">) {
  const { id } = await params;
  await connection();
  const order = await prisma.order.findUnique({ where: { id }, include: { scan: true } });
  if (!order) notFound();
  if (order.status === "MATCHED") redirect(`/orders/${id}/bin`);
  const dish = getDish(order.stallSlug, order.dishSlug);

  let existing: ScanResult | null = null;
  if (order.scan) {
    let items: ScanResult["items"] = [];
    try {
      items = JSON.parse(order.scan.items);
    } catch {}
    existing = {
      percentRemaining: order.scan.percentRemaining,
      summary: order.scan.summary,
      items,
      confidence: order.scan.confidence,
      method: order.scan.method,
    };
  }

  return (
    <div className="flex flex-1 flex-col">
      <OrderSteps current={1} />
      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        <div className="flex items-center justify-between text-sm">
          <Link href={`/orders/${id}`} className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" /> Order #{order.code}
          </Link>
          {dish && (
            <span className="text-muted-foreground">
              {dish.emoji} {dish.name}
            </span>
          )}
        </div>
        <PhotoFlow orderId={id} existing={existing} />
      </div>
    </div>
  );
}
