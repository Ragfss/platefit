import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowDownRight, ArrowUpRight, BadgeCheck, CheckCircle2, Lightbulb, ShieldAlert, Store, TrendingDown } from "lucide-react";
import { ComponentStackChart, DishChart, PlateVsUnsoldChart, TrendChart } from "@/components/vendor/charts";
import { PORTIONS, getStall, type Portion } from "@/config/koufu";
import { getVendorStats, type Recommendation } from "@/lib/vendor-stats";
import { cn } from "@/lib/utils";

export default async function StallDashboard({ params }: PageProps<"/vendor/[stall]">) {
  const { stall: slug } = await params;
  if (getStall(slug)?.foodCourtId !== "koufu-ntu") notFound(); // vendor dashboard covers Koufu only
  await connection();
  const s = await getVendorStats(slug);
  const { current: cur, previous: prev } = s.kpis;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight">
            {s.stall.emoji} {s.stall.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {s.stall.unit} · Last 6 weeks · {s.totals.plates.toLocaleString()} plates matched ·{" "}
            {s.totals.verifiedRate.toFixed(0)}% verified
          </p>
        </div>
        <span className="rounded-full bg-card px-3 py-1 text-xs text-muted-foreground ring-1 ring-foreground/10">
          KPIs compare last 7 days with the 7 days before
        </span>
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Plate waste" value={`${cur.wasteKg.toFixed(1)} kg`} delta={pctChange(cur.wasteKg, prev.wasteKg)} lowerIsBetter sub={`${cur.plates} plates`} />
        <Kpi label="Avg left per plate" value={`${Math.round(cur.perPlate)} g`} delta={pctChange(cur.perPlate, prev.perPlate)} lowerIsBetter sub={`${cur.wastePct.toFixed(1)}% of food served`} />
        <Kpi label="Fit-plate rate" value={`${cur.fitRate.toFixed(0)}%`} delta={cur.fitRate - prev.fitRate} deltaUnit="pts" sub="plates under 10% left" />
        <Kpi label="Cost of plate waste" value={`S$${cur.cost.toFixed(2)}`} delta={pctChange(cur.cost, prev.cost)} lowerIsBetter sub="ingredient cost, this week" />
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="Plate waste rate over time"
          description="Share of food served that comes back in the bin"
          action={
            s.changeImpact && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#006300]/10 px-2.5 py-1 text-xs font-semibold text-[#006300]">
                <TrendingDown className="size-3.5" /> {s.changeImpact.before}% → {s.changeImpact.after}% after {s.changeImpact.date}
              </span>
            )
          }
        >
          <TrendChart data={s.trend} change={s.changeImpact} />
          {s.changeImpact && (
            <p className="mt-2 text-xs text-muted-foreground">
              Dashed line: {s.changeImpact.note} on {s.changeImpact.date}.
            </p>
          )}
        </Panel>

        <Panel title="Recommendations" description="Generated from the last 2 weeks of scans">
          <ul className="flex flex-col gap-3">
            {s.recommendations.length === 0 && (
              <li className="text-sm text-muted-foreground">No issues detected. Portions look well matched.</li>
            )}
            {s.recommendations.map((r, i) => (
              <RecCard key={i} rec={r} />
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Waste by food type" description="Weekly plate waste, kg">
          <ComponentStackChart data={s.weekly} components={s.usedComponents} />
        </Panel>
        <Panel title="Plate waste vs unsold food" description="Weekly kg: what students leave vs what the kitchen doesn't sell">
          <PlateVsUnsoldChart data={s.weekly} />
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Panel className="lg:col-span-2" title="Waste by dish" description="Average grams left per plate, last 14 days">
          <DishChart data={s.byDish} />
        </Panel>
        <Panel className="lg:col-span-3" title="Recent bin scans" description="Live from the smart bins at tray return">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Time</th>
                  <th className="py-2 pr-3 font-medium">Dish</th>
                  <th className="py-2 pr-3 text-right font-medium">Left</th>
                  <th className="py-2 pr-3 font-medium">Bin</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {s.recent.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 pr-3 whitespace-nowrap text-muted-foreground">
                      {r.time}
                      {r.live && <span className="ml-1.5 rounded bg-primary/10 px-1 py-0.5 text-[10px] font-bold text-primary">LIVE</span>}
                    </td>
                    <td className="py-2 pr-3">
                      {r.dish} <span className="text-muted-foreground">· {PORTIONS[r.portion as Portion].short}</span>
                    </td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap">
                      {r.wasteGrams} g <span className="text-muted-foreground">({r.pct}%)</span>
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground">{r.bin}</td>
                    <td className="py-2">
                      {r.verified ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#006300]">
                          <BadgeCheck className="size-3.5" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309]">
                          <ShieldAlert className="size-3.5" /> Unverified
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function pctChange(cur: number, prev: number) {
  return prev ? ((cur - prev) / prev) * 100 : 0;
}

function Kpi({
  label,
  value,
  delta,
  sub,
  lowerIsBetter = false,
  deltaUnit = "%",
}: {
  label: string;
  value: string;
  delta: number;
  sub: string;
  lowerIsBetter?: boolean;
  deltaUnit?: string;
}) {
  const good = lowerIsBetter ? delta < 0 : delta > 0;
  const flat = Math.abs(delta) < 0.5;
  return (
    <div className="rounded-2xl bg-card p-4 ring-1 ring-foreground/8">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-2xl font-extrabold">{value}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
        {!flat && (
          <span className={cn("inline-flex items-center font-semibold", good ? "text-[#006300]" : "text-[#d03b3b]")}>
            {delta < 0 ? <ArrowDownRight className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
            {Math.abs(delta).toFixed(deltaUnit === "%" ? 0 : 1)}
            {deltaUnit === "%" ? "%" : " pts"}
          </span>
        )}
        <span className="text-muted-foreground">{sub}</span>
      </div>
    </div>
  );
}

function Panel({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("rounded-2xl bg-card p-4 ring-1 ring-foreground/8 sm:p-5", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold">{title}</h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function RecCard({ rec }: { rec: Recommendation }) {
  const Icon = rec.kind === "success" ? CheckCircle2 : rec.kind === "unsold" ? Store : Lightbulb;
  return (
    <li
      className={cn(
        "rounded-xl p-3.5 ring-1",
        rec.kind === "success" ? "bg-[#006300]/5 ring-[#006300]/20" : "bg-muted/50 ring-foreground/8",
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={cn("mt-0.5 size-4 shrink-0", rec.kind === "success" ? "text-[#006300]" : "text-[#b45309]")} />
        <div className="flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold leading-snug">{rec.title}</p>
            {rec.stat && <span className="shrink-0 text-xs font-bold tabular text-muted-foreground">{rec.stat}</span>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{rec.body}</p>
          {rec.savingsPerWeek !== undefined && (
            <p className="mt-2 text-sm font-semibold">
              Estimated savings: <span className="text-[#006300]">S${rec.savingsPerWeek.toFixed(0)}/week</span>
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
