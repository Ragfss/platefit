import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// Cancel an order that hasn't been scanned yet. Once a plate photo exists the order is kept.
export async function DELETE(_req: Request, ctx: RouteContext<"/api/orders/[id]">) {
  const { id } = await ctx.params;
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order || order.source !== "LIVE") return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.status !== "PLACED") {
    return NextResponse.json({ error: "This order already has a plate scan, so it can't be cancelled." }, { status: 409 });
  }
  await prisma.order.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
