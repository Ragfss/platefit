import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, BadgeCheck, Camera, Gift, Leaf, Scale, ScanLine, ShieldAlert, Sparkles, Target, Users } from "lucide-react";
import { ResetDemoButton } from "@/components/student/reset-demo";
import { buttonVariants } from "@/components/ui/button";
import { POINTS_RULES, getDish, getStall } from "@/config/koufu";
import { getProfile } from "@/lib/profile";
import { getStudentPoints } from "@/lib/student-stats";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Points · PlateFit" };

export default async function PointsPage() {
  await connection();
  const [p, profile] = await Promise.all([getStudentPoints(), getProfile()]);
  const { balance, scanPts, fitPts, fitCount, campusAvg, savedGrams } = p;

  return (
    <div className="flex flex-col gap-4 px-4 py-6">
      <section className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-emerald-600 via-green-700 to-teal-800 p-5 text-white shadow-[var(--shadow-raised)]">
        <Leaf className="absolute -right-6 -bottom-8 size-40 rotate-12 text-white/10" aria-hidden />
        <p className="text-body font-medium opacity-90">{profile.name} · PlateFit points</p>
        <p className="mt-1 flex items-center gap-2 font-numeric text-display">
          <Sparkles className="size-8 fill-amber-300 text-amber-300" aria-hidden />
          {balance}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur">
            <p className="text-xs opacity-85">Scan points</p>
            <p className="text-lg font-bold tabular">{scanPts}</p>
          </div>
          <div className="rounded-xl bg-white/15 px-3 py-2 backdrop-blur">
            <p className="text-xs opacity-85">Fit bonus</p>
            <p className="text-lg font-bold tabular">{fitPts}</p>
          </div>
        </div>
        <Link
          href="/rewards"
          className="relative mt-3 flex min-h-11 items-center justify-between rounded-xl bg-white px-3 text-body font-semibold text-emerald-900"
        >
          <span className="flex items-center gap-2">
            <Gift className="size-4" aria-hidden />
            {p.redeemedPts > 0 ? `${p.redeemedPts} pts redeemed · see rewards` : "Spend points on rewards"}
          </span>
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <section className="grid grid-cols-3 gap-2">
        <MiniStat icon={ScanLine} label="Verified scans" value={String(p.verifiedCount)} />
        <MiniStat icon={Target} label="Fit plates" value={String(fitCount)} />
        <MiniStat icon={Leaf} label="Food saved" value={savedGrams >= 1000 ? `${(savedGrams / 1000).toFixed(1)} kg` : `${Math.round(savedGrams)} g`} />
      </section>
      <p className="-mt-2 px-1 text-xs text-muted-foreground">
        Food saved = how much less you left than the average Koufu plate ({Math.round(campusAvg)}% left).
      </p>

      <section className="surface p-4">
        <h2 className="flex items-center gap-2 text-subtitle">
          <Users className="size-4 text-primary" /> Koufu this week
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="font-numeric text-stat">{p.week.scans.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">plates scanned</p>
          </div>
          <div>
            <p className="font-numeric text-stat">{Math.round(p.week.fitRate)}%</p>
            <p className="text-xs text-muted-foreground">fit plates</p>
          </div>
          <div>
            <p className="font-numeric text-stat text-emerald-700">
              {p.week.downPct > 0 ? `−${p.week.downPct}%` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">waste per plate vs launch</p>
          </div>
        </div>
      </section>

      <section className="surface">
        <h2 className="border-b px-4 py-3 text-subtitle">Recent scans</h2>
        {!p.hasHistory ? (
          <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
              <Camera className="size-7" aria-hidden />
            </span>
            <p className="mt-1 text-subtitle">No scans yet</p>
            <p className="text-body text-muted-foreground">
              Order a meal, snap your plate when you&apos;re done and tap the bin — your first scan earns at least{" "}
              {POINTS_RULES.scanPoints} points.
            </p>
            <Link href="/map" className={cn(buttonVariants({ size: "lg" }), "mt-2")}>
              Find a food court <ArrowRight />
            </Link>
          </div>
        ) : (
          <ul className="divide-y">
            {p.history.map((o) => {
              const dish = getDish(o.stallSlug, o.dishSlug);
              const pts = o.points.reduce((s, p) => s + p.points, 0);
              const fit = o.points.some((p) => p.type === "FIT_BONUS");
              return (
                <li key={o.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-xl">{dish?.emoji ?? "🍽️"}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{dish?.name ?? o.dishSlug}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {getStall(o.stallSlug)?.name} ·{" "}
                      {o.createdAt.toLocaleDateString("en-SG", { day: "numeric", month: "short" })} ·{" "}
                      {Math.round(o.match!.binPercent)}% left
                    </p>
                  </div>
                  <div className="text-right">
                    {o.match!.verified ? (
                      <>
                        <p className="font-bold text-primary tabular">+{pts}</p>
                        <p className="flex items-center justify-end gap-0.5 text-caption text-muted-foreground">
                          {fit ? <><Target className="size-3.5" aria-hidden /> Fit bonus</> : <><BadgeCheck className="size-3.5" aria-hidden /> Verified</>}
                        </p>
                      </>
                    ) : (
                      <p className="flex items-center gap-1 text-caption font-semibold text-amber-800">
                        <ShieldAlert className="size-3.5" aria-hidden /> Unverified
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-[var(--radius-card)] border border-dashed p-4">
        <h2 className="text-subtitle">How points work</h2>
        <ul className="mt-2 space-y-2 text-sm">
          <li className="flex gap-2.5">
            <ScanLine className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              <span className="font-semibold">+{POINTS_RULES.scanPoints} scan points</span> for every verified photo + bin
              match, however much is left.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Target className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              <span className="font-semibold">+{POINTS_RULES.fitBonusPoints} fit bonus</span> when less than{" "}
              {POINTS_RULES.fitThresholdPercent}% of your portion is left.
            </span>
          </li>
          <li className="flex gap-2.5">
            <Scale className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>Scans are verified when your photo and the bin weight agree.</span>
          </li>
        </ul>
      </section>

      <div className="flex justify-center">
        <ResetDemoButton />
      </div>
    </div>
  );
}

function MiniStat({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="surface p-3">
      <Icon className="size-4 text-primary" aria-hidden />
      <p className="mt-1.5 font-numeric text-stat">{value}</p>
      <p className="text-caption text-muted-foreground">{label}</p>
    </div>
  );
}
