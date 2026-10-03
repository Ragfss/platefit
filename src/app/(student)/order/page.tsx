import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ChevronRight, Leaf } from "lucide-react";
import { DEMO_STUDENT, STALLS, formatPrice, getDish } from "@/config/koufu";
import { prisma } from "@/lib/db";

export default async function OrderHome() {
  await connection();
  const active = await prisma.order.findFirst({
    where: { studentId: DEMO_STUDENT.id, source: "LIVE", status: { not: "MATCHED" } },
    orderBy: { createdAt: "desc" },
  });
  const activeDish = active && getDish(active.stallSlug, active.dishSlug);
  const activeNext = active?.status === "SCANNED" ? "/bin" : "";

  return (
    <div className="flex flex-col gap-5 px-4 py-5">
      <section>
        <p className="text-sm text-muted-foreground">Hi {DEMO_STUDENT.name.split(" ")[0]} 👋</p>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight">What are you eating today?</h1>
      </section>

      {active && activeDish && (
        <Link
          href={`/orders/${active.id}${activeNext}`}
          className="flex items-center gap-3 rounded-2xl bg-primary p-4 text-primary-foreground shadow-md shadow-primary/20"
        >
          <span className="text-3xl">{activeDish.emoji}</span>
          <span className="flex-1">
            <span className="block text-xs font-medium opacity-80">Order #{active.code} in progress</span>
            <span className="block font-semibold">{activeDish.name}</span>
          </span>
          <span className="flex items-center gap-1 text-sm font-semibold">
            Continue <ArrowRight className="size-4" />
          </span>
        </Link>
      )}

      <div className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
        <Leaf className="mt-0.5 size-4 shrink-0 text-emerald-600" />
        <p>
          <span className="font-semibold">Not that hungry?</span> Small portions cost less, and finishing your plate earns a
          fit bonus.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">Stalls at Koufu</h2>
        {STALLS.map((stall) => {
          const from = Math.min(...stall.dishes.map((d) => d.priceCents));
          return (
            <Link
              key={stall.slug}
              href={`/order/${stall.slug}`}
              className="group flex items-center gap-3.5 rounded-2xl bg-card p-3 ring-1 ring-foreground/8 transition hover:shadow-md active:scale-[0.99]"
            >
              <span
                className={`grid size-16 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-3xl shadow-inner ${stall.gradient}`}
              >
                {stall.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{stall.name}</span>
                <span className="block truncate text-sm text-muted-foreground">{stall.tagline}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {stall.unit} · {stall.dishes.length} items · from {formatPrice(from)}
                </span>
              </span>
              <ChevronRight className="size-5 text-muted-foreground transition group-hover:translate-x-0.5" />
            </Link>
          );
        })}
      </section>
    </div>
  );
}

