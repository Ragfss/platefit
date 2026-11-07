import { NextResponse } from "next/server";
import { z } from "zod";
import { getDish, type Portion } from "@/config/koufu";
import { analyzePlate, VisionError } from "@/lib/claude";
import { prisma } from "@/lib/db";
import { allowVisionCall } from "@/lib/rate-limit";
import { parseOptions, servedForOrder } from "@/lib/orders";

export const maxDuration = 60;

const Body = z.object({
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  // ~6 MB of base64; the client downsizes photos to well under this.
  imageBase64: z.string().min(100).max(6_000_000),
});

const STATUS: Record<VisionError["code"], number> = {
  NO_API_KEY: 503,
  TIMEOUT: 504,
  RATE_LIMITED: 429,
  UPSTREAM: 502,
  REFUSED: 422,
  BAD_OUTPUT: 502,
};

export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/analyze">) {
  const { id } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID", message: "Invalid photo upload." }, { status: 400 });

  const order = await prisma.order.findUnique({ where: { id }, include: { match: true } });
  if (!order) return NextResponse.json({ error: "NOT_FOUND", message: "Order not found." }, { status: 404 });
  if (order.match) return NextResponse.json({ error: "ALREADY_MATCHED", message: "This order is already complete." }, { status: 409 });
  const dish = getDish(order.stallSlug, order.dishSlug);
  if (!dish) return NextResponse.json({ error: "NOT_FOUND", message: "Dish no longer on the menu." }, { status: 404 });

  if (!allowVisionCall(req)) {
    return NextResponse.json(
      { error: "RATE_LIMITED", message: "Too many photo checks right now. Please try again later." },
      { status: 429 },
    );
  }

  const served = (await servedForOrder(order.stallSlug, order.dishSlug, order.portion as Portion, parseOptions(order.options), order.createdAt))!;

  try {
    const result = await analyzePlate({ ...parsed.data, dish, portion: order.portion as Portion, served });
    if (!result.isFoodPlate) {
      return NextResponse.json(
        { error: "NOT_A_PLATE", message: "That doesn't look like your plate. Please take a photo of your finished meal." },
        { status: 422 },
      );
    }
    const data = {
      percentRemaining: result.overallPercentRemaining,
      summary: result.summary,
      items: JSON.stringify(result.items),
      confidence: result.confidence,
      method: "AI",
    };
    await prisma.$transaction([
      prisma.plateScan.upsert({ where: { orderId: id }, create: { orderId: id, ...data }, update: { ...data, createdAt: new Date() } }),
      prisma.order.update({ where: { id }, data: { status: "SCANNED" } }),
    ]);
    return NextResponse.json({ ...data, items: result.items });
  } catch (err) {
    if (err instanceof VisionError) {
      console.error(`[analyze] ${err.code}: ${err.message}`);
      return NextResponse.json({ error: err.code, message: err.message }, { status: STATUS[err.code] });
    }
    console.error("[analyze] unexpected", err);
    return NextResponse.json({ error: "UPSTREAM", message: "Something went wrong analysing the photo." }, { status: 500 });
  }
}
