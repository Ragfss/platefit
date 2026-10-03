import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

// Offline fallback for the showcase: if the vision API is unreachable, the presenter can enter
// an estimate so the rest of the flow can still be demonstrated. Stored as DEMO_FALLBACK.
const Body = z.object({ percentRemaining: z.number().min(0).max(100) });

export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/estimate">) {
  const { id } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID" }, { status: 400 });
  const order = await prisma.order.findUnique({ where: { id }, include: { match: true } });
  if (!order) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
  if (order.match) return NextResponse.json({ error: "ALREADY_MATCHED" }, { status: 409 });

  const pct = Math.round(parsed.data.percentRemaining);
  const data = {
    percentRemaining: pct,
    summary: `Offline demo estimate: about ${pct}% of the meal left.`,
    items: "[]",
    confidence: "low",
    method: "DEMO_FALLBACK",
  };
  await prisma.$transaction([
    prisma.plateScan.upsert({ where: { orderId: id }, create: { orderId: id, ...data }, update: data }),
    prisma.order.update({ where: { id }, data: { status: "SCANNED" } }),
  ]);
  return NextResponse.json({ ...data, items: [] });
}
