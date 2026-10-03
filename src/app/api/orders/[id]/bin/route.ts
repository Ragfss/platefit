import { NextResponse } from "next/server";
import { z } from "zod";
import { BINS, type Component, type Portion } from "@/config/koufu";
import { prisma } from "@/lib/db";
import { parseOptions, servedForOrder } from "@/lib/orders";
import { evaluateMatch, pointsFor, simulateBinWeight, wasteByComponent, type PlateItem } from "@/lib/waste";

const Body = z.object({ forceMismatch: z.boolean().default(false) });

async function serialize(orderId: string) {
  const match = await prisma.match.findUnique({ where: { orderId }, include: { binEvent: true } });
  const points = await prisma.pointsEntry.findMany({ where: { orderId } });
  if (!match) return null;
  return {
    binId: match.binEvent.binId,
    binLabel: BINS.find((b) => b.id === match.binEvent.binId)?.label ?? "",
    weightGrams: match.wasteGrams,
    photoPercent: match.photoPercent,
    binPercent: match.binPercent,
    discrepancy: match.discrepancy,
    verified: match.verified,
    points: points.map((p) => ({ type: p.type, points: p.points })),
  };
}

export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/bin">) {
  const { id } = await ctx.params;
  const { forceMismatch } = Body.parse((await req.json().catch(() => ({}))) ?? {});

  const order = await prisma.order.findUnique({ where: { id }, include: { scan: true, match: true } });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.match) return NextResponse.json(await serialize(id)); // idempotent on refresh/double-tap
  if (!order.scan) return NextResponse.json({ error: "Take a plate photo first" }, { status: 409 });

  const served = (await servedForOrder(order.stallSlug, order.dishSlug, order.portion as Portion, parseOptions(order.options), order.createdAt))!;
  let items: PlateItem[] = [];
  try {
    items = JSON.parse(order.scan.items);
  } catch {}
  const waste = wasteByComponent(served, items, order.scan.percentRemaining);
  const expectedWaste = Object.values(waste).reduce((s, g) => s + (g ?? 0), 0);

  const weight = simulateBinWeight(expectedWaste, order.servedGrams, { forceMismatch });
  const { binPercent, discrepancy, verified } = evaluateMatch(order.servedGrams, order.scan.percentRemaining, weight);
  const bin = BINS[Math.floor(Math.random() * BINS.length)];
  const now = new Date();
  const scale = expectedWaste > 0 ? weight / expectedWaste : 0;

  await prisma.$transaction(async (tx) => {
    const binEvent = await tx.binEvent.create({ data: { binId: bin.id, weightGrams: weight, detectedAt: now } });
    const match = await tx.match.create({
      data: {
        orderId: id,
        binEventId: binEvent.id,
        photoPercent: order.scan!.percentRemaining,
        binPercent,
        wasteGrams: weight,
        verified,
        discrepancy,
      },
    });
    const wasteRows = (Object.entries(waste) as [Component, number][])
      .filter(([, g]) => g * scale >= 0.5)
      .map(([component, g]) => ({
        matchId: match.id,
        stallSlug: order.stallSlug,
        dishSlug: order.dishSlug,
        component,
        grams: Math.round(g * scale * 10) / 10,
        createdAt: now,
      }));
    if (wasteRows.length) await tx.wasteItem.createMany({ data: wasteRows });
    const pts = pointsFor(verified, binPercent);
    if (pts.length) {
      await tx.pointsEntry.createMany({
        data: pts.map((p) => ({ ...p, studentId: order.studentId, orderId: id, createdAt: now })),
      });
    }
    await tx.order.update({ where: { id }, data: { status: "MATCHED" } });
  });

  return NextResponse.json(await serialize(id));
}
