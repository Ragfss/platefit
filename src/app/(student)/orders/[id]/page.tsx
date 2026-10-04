import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Camera, CheckCircle2, Clock } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { CancelOrderButton } from "@/components/student/cancel-order";
import { OrderSteps } from "@/components/student/order-steps";
import { PrepStatus } from "@/components/student/prep-status";
import { getFoodCourt } from "@/config/food-courts";
import { PORTIONS, formatPrice, getDish, getStall, type Portion } from "@/config/koufu";
import { prisma } from "@/lib/db";
import { parseOptions } from "@/lib/orders";
import { cn } from "@/lib/utils";

export default async function OrderConfirmation({ params }: PageProps<"/orders/[id]">) {
  const { id } = await params;
  await connection();
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) notFound();
  const stall = getStall(order.stallSlug);
  const dish = getDish(order.stallSlug, order.dishSlug);
  if (!stall || !dish) notFound();

  const optionLabels = parseOptions(order.options).map((o) => dish.options?.find((d) => d.id === o)?.label ?? o);
  const time = order.createdAt.toLocaleTimeString("en-SG", { hour: "numeric", minute: "2-digit" });
  const next =
    order.status === "MATCHED"
      ? { href: `/orders/${id}/bin`, label: "View result" }
      : order.status === "SCANNED"
        ? { href: `/orders/${id}/bin`, label: "Continue to bin" }
        : { href: `/scan?order=${id}`, label: "I've finished — scan my plate" };

  return (
    <div className="flex flex-1 flex-col">
      <OrderSteps current={order.status === "PLACED" ? 0 : order.status === "SCANNED" ? 2 : 3} />
      <div className="flex flex-1 flex-col gap-4 px-4 py-5">
        <section className="flex flex-col items-center text-center">
          <span className="grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-600 animate-in zoom-in-50 duration-500">
            <CheckCircle2 className="size-9" />
          </span>
          <h1 className="mt-3 text-title">Order placed!</h1>
          <p className="text-body text-muted-foreground">Show this number at the counter</p>
          <p className="mt-2 font-numeric text-display text-primary">#{order.code}</p>
        </section>

        <PrepStatus placedAt={order.createdAt.toISOString()} />

        <section className="surface">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <p className="font-bold">{stall.name}</p>
              <p className="text-xs text-muted-foreground">
                {getFoodCourt(stall.foodCourtId)?.name} · {stall.unit}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3.5" /> {time}
            </span>
          </div>
          <div className="flex gap-3 px-4 py-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-muted text-2xl">{dish.emoji}</span>
            <div className="flex-1">
              <div className="flex justify-between gap-2">
                <p className="font-semibold">{dish.name}</p>
                <p className="font-semibold tabular">{formatPrice(order.priceCents)}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                {PORTIONS[order.portion as Portion].label} portion · ~{order.servedGrams} g
              </p>
              {optionLabels.length > 0 && <p className="text-sm text-muted-foreground">{optionLabels.join(", ")}</p>}
            </div>
          </div>
          <div className="flex justify-between border-t border-dashed px-4 py-3 text-sm">
            <span className="text-muted-foreground">Paid · Demo wallet</span>
            <span className="font-bold tabular">Total {formatPrice(order.priceCents)}</span>
          </div>
        </section>

        <div className="mt-auto flex flex-col gap-2 pt-2">
          {order.status === "PLACED" && (
            <p className="text-center text-caption text-muted-foreground">Demo: tap below once you&apos;ve “finished” your meal.</p>
          )}
          <Link href={next.href} className={cn(buttonVariants({ size: "xl" }), "w-full")}>
            {order.status === "PLACED" && <Camera />}
            {next.label}
          </Link>
          {order.status === "PLACED" && order.source === "LIVE" && <CancelOrderButton orderId={id} code={order.code} />}
        </div>
      </div>
    </div>
  );
}
