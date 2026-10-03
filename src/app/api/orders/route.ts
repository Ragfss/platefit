import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_STUDENT, dishPrice, getDish, PORTIONS } from "@/config/koufu";
import { prisma } from "@/lib/db";
import { servedForOrder, totalGrams } from "@/lib/orders";

const Body = z.object({
  stallSlug: z.string(),
  dishSlug: z.string(),
  portion: z.enum(Object.keys(PORTIONS) as ["SMALL", "REGULAR", "LARGE"]),
  options: z.array(z.string()).max(10).default([]),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid order" }, { status: 400 });
  const { stallSlug, dishSlug, portion } = parsed.data;

  const dish = getDish(stallSlug, dishSlug);
  if (!dish) return NextResponse.json({ error: "Unknown dish" }, { status: 404 });
  const options = parsed.data.options.filter((id) => dish.options?.some((o) => o.id === id));

  const served = (await servedForOrder(stallSlug, dishSlug, portion, options))!;
  const count = await prisma.order.count({ where: { source: "LIVE" } });
  const order = await prisma.order.create({
    data: {
      code: `P${String(101 + (count % 899))}`,
      studentId: DEMO_STUDENT.id,
      stallSlug,
      dishSlug,
      portion,
      options: JSON.stringify(options),
      priceCents: dishPrice(dish, portion),
      servedGrams: totalGrams(served),
    },
  });
  return NextResponse.json({ id: order.id });
}
