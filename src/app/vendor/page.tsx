import Link from "next/link";
import { connection } from "next/server";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import { VENDOR_STALLS } from "@/config/koufu";
import { getStallOverview } from "@/lib/vendor-stats";

export default async function VendorOverview() {
  await connection();
  const overview = await getStallOverview();
  const totalKg = Object.values(overview).reduce((s, v) => s + v.wasteKg, 0);
  const totalPlates = Object.values(overview).reduce((s, v) => s + v.plates, 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight">Food court overview</h1>
        <p className="text-sm text-muted-foreground">
          Last 7 days · {totalPlates.toLocaleString()} plates scanned · {totalKg.toFixed(0)} kg plate waste logged
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {VENDOR_STALLS.map((s) => {
          const o = overview[s.slug];
          const down = (o?.deltaPct ?? 0) < 0;
          return (
            <Link
              key={s.slug}
              href={`/vendor/${s.slug}`}
              className="group flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/8 transition hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <span className={`grid size-11 place-items-center rounded-xl bg-gradient-to-br text-2xl ${s.gradient}`}>{s.emoji}</span>
                <div className="flex-1">
                  <p className="font-bold">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.unit}</p>
                </div>
                <ChevronRight className="size-5 text-muted-foreground transition group-hover:translate-x-0.5" />
              </div>
              {o ? (
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Waste rate</p>
                    <p className="text-lg font-bold tabular">{o.wastePct.toFixed(1)}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">vs last week</p>
                    <p className={`flex items-center text-lg font-bold tabular ${down ? "text-[#006300]" : "text-[#d03b3b]"}`}>
                      {down ? <ArrowDownRight className="size-4" /> : <ArrowUpRight className="size-4" />}
                      {Math.abs(o.deltaPct).toFixed(1)} pts
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Plates</p>
                    <p className="text-lg font-bold tabular">{o.plates}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No scans this week</p>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
