import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { OrderSteps } from "@/components/student/order-steps";
import { PhotoFlow, type ScanResult } from "@/components/student/photo-flow";
import type { PickerCanteen } from "@/components/student/quick-meal-picker";
import { FOOD_COURTS, getFoodCourt } from "@/config/food-courts";
import { DEMO_STUDENT, formatPrice, getDish, getStall, stallsAt } from "@/config/koufu";
import { prisma } from "@/lib/db";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Scan · PlateFit" };

export default async function ScanPage({ searchParams }: PageProps<"/scan">) {
  await connection();
  const { order: requested } = await searchParams;

  const active = await prisma.order.findMany({
    where: { studentId: DEMO_STUDENT.id, source: "LIVE", status: { not: "MATCHED" } },
    include: { scan: true },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  // A finished order has nothing left to scan: show its result instead.
  if (typeof requested === "string" && !active.some((o) => o.id === requested)) {
    const done = await prisma.order.findUnique({ where: { id: requested }, select: { status: true } });
    if (done?.status === "MATCHED") redirect(`/orders/${requested}/bin`);
  }

  const selected = active.find((o) => o.id === requested) ?? active[0];

  if (!selected) {
    const canteens: PickerCanteen[] = FOOD_COURTS.filter((c) => stallsAt(c.id).length > 0).map((c) => ({
      id: c.id,
      name: c.name,
      stalls: stallsAt(c.id).map((s) => ({
        slug: s.slug,
        name: s.name,
        emoji: s.emoji,
        dishes: s.dishes.map((d) => ({ slug: d.slug, name: d.name, emoji: d.emoji, price: formatPrice(d.priceCents) })),
      })),
    }));
    return (
      // No order yet: the camera is still the first thing you see; the meal is asked for after the photo.
      <div className="flex flex-1 flex-col gap-4 px-4 py-6">
        <PhotoFlow orderId={null} existing={null} canteens={canteens} />
        <p className="text-center text-caption text-muted-foreground">
          Ordering in the app?{" "}
          <Link href="/order" className="font-semibold text-primary underline-offset-4 hover:underline">
            Order first
          </Link>{" "}
          and your meal will be ready to scan here.
        </p>
      </div>
    );
  }

  const dish = getDish(selected.stallSlug, selected.dishSlug);
  const stall = getStall(selected.stallSlug);
  let existing: ScanResult | null = null;
  if (selected.scan) {
    let items: ScanResult["items"] = [];
    try {
      items = JSON.parse(selected.scan.items);
    } catch {}
    existing = {
      percentRemaining: selected.scan.percentRemaining,
      summary: selected.scan.summary,
      items,
      confidence: selected.scan.confidence,
      method: selected.scan.method,
    };
  }

  return (
    <div className="flex flex-1 flex-col">
      <OrderSteps current={selected.scan ? 2 : 1} />
      <div className="flex flex-1 flex-col gap-4 px-4 py-4">
        {active.length > 1 && (
          <nav aria-label="Choose which meal to scan" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {active.map((o) => {
              const d = getDish(o.stallSlug, o.dishSlug);
              const on = o.id === selected.id;
              return (
                <Link
                  key={o.id}
                  href={`/scan?order=${o.id}`}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 px-3 text-body font-semibold transition",
                    on ? "border-primary bg-secondary text-secondary-foreground" : "border-border text-muted-foreground",
                  )}
                >
                  <span aria-hidden>{d?.emoji}</span> #{o.code}
                </Link>
              );
            })}
          </nav>
        )}
        <div className="surface flex items-center gap-3 p-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-muted text-2xl" aria-hidden>
            {dish?.emoji ?? "🍽️"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-subtitle">{dish?.name ?? selected.dishSlug}</p>
            <p className="truncate text-caption text-muted-foreground">
              Order #{selected.code} · {stall?.name}
              {stall && ` · ${getFoodCourt(stall.foodCourtId)?.name}`}
            </p>
          </div>
        </div>
        <PhotoFlow key={selected.id} orderId={selected.id} existing={existing} />
      </div>
    </div>
  );
}
