import type { Metadata } from "next";
import { connection } from "next/server";
import { Leaf } from "lucide-react";
import { ActiveOrderBanner } from "@/components/student/active-order-banner";
import { CanteenList, type CanteenView } from "@/components/student/canteen-list";
import { FOOD_COURTS } from "@/config/food-courts";
import { stallsAt } from "@/config/koufu";
import { getProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Order · PlateFit" };

export default async function OrderHome() {
  await connection();
  const profile = await getProfile();

  const canteens: CanteenView[] = FOOD_COURTS.map((c) => {
    const stalls = stallsAt(c.id);
    const prices = stalls.flatMap((s) => s.dishes.map((d) => d.priceCents));
    return {
      ...c,
      stallCount: stalls.length,
      fromCents: prices.length ? Math.min(...prices) : null,
      stallEmojis: stalls.map((s) => s.emoji),
    };
  });

  return (
    <div className="flex flex-col gap-4 px-4 py-6">
      <section>
        <p className="text-body text-muted-foreground">Hi {profile.name} 👋</p>
        <h1 className="text-title">Where are you eating today?</h1>
      </section>

      <ActiveOrderBanner />

      <div className="flex gap-3 rounded-[var(--radius-card)] border border-emerald-200 bg-emerald-50 p-4 text-body text-emerald-900">
        <Leaf className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden />
        <p>
          <span className="font-semibold">Not that hungry?</span> Small portions cost less, and finishing your plate earns
          a fit bonus.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle">Choose a canteen</h2>
        <CanteenList canteens={canteens} />
      </section>
    </div>
  );
}
