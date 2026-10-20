import Link from "next/link";
import { ArrowRight, ScanLine } from "lucide-react";
import { DEMO_STUDENT, getDish } from "@/config/koufu";
import { prisma } from "@/lib/db";

/** "Order in progress" shortcut: straight to the scan, or to the bin once the plate is scanned. */
export async function ActiveOrderBanner() {
  const active = await prisma.order.findFirst({
    where: { studentId: DEMO_STUDENT.id, source: "LIVE", status: { not: "MATCHED" } },
    orderBy: { createdAt: "desc" },
  });
  const dish = active && getDish(active.stallSlug, active.dishSlug);
  if (!active || !dish) return null;
  const scanned = active.status === "SCANNED";

  return (
    <Link
      href={scanned ? `/orders/${active.id}/bin` : `/scan?order=${active.id}`}
      className="flex min-h-16 items-center gap-3 rounded-[var(--radius-card)] bg-primary p-4 text-primary-foreground shadow-[var(--shadow-raised)]"
    >
      <span className="text-3xl" aria-hidden>
        {dish.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-caption opacity-90">Order #{active.code} in progress</span>
        <span className="block truncate text-subtitle">{dish.name}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-body font-semibold">
        {scanned ? (
          <>
            Go to bin <ArrowRight className="size-4" aria-hidden />
          </>
        ) : (
          <>
            <ScanLine className="size-4" aria-hidden /> Scan plate
          </>
        )}
      </span>
    </Link>
  );
}
