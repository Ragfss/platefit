import { connection } from "next/server";
import { BadgeCheck, Leaf, Scale, ScanLine, ShieldAlert, Sparkles, Target, Users } from "lucide-react";
import { ResetDemoButton } from "@/components/student/reset-demo";
import { DEMO_STUDENT, POINTS_RULES, getDish, getStall } from "@/config/koufu";
import { getStudentPoints } from "@/lib/student-stats";

export default async function PointsPage() {
  await connection();
  const p = await getStudentPoints();
  const { balance, scanPts, fitPts, fitCount, campusAvg, savedGrams } = p;

  return (
    <div className="flex flex-col gap-4 px-4 py-5">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 via-green-600 to-teal-700 p-5 text-white shadow-xl shadow-emerald-700/20">
        <Leaf className="absolute -right-6 -bottom-8 size-40 rotate-12 text-white/10" />
        <p className="text-sm font-medium opacity-90">{DEMO_STUDENT.name} · PlateFit points</p>
        <p className="mt-1 flex items-center gap-2 font-heading text-5xl font-black tabular">
          <Sparkles className="size-8 fill-amber-300 text-amber-300" />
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
      </section>

      <section className="grid grid-cols-3 gap-2">
        <MiniStat icon={ScanLine} label="Verified scans" value={String(p.verifiedCount)} />
        <MiniStat icon={Target} label="Fit plates" value={String(fitCount)} />
        <MiniStat icon={Leaf} label="Food saved" value={savedGrams >= 1000 ? `${(savedGrams / 1000).toFixed(1)} kg` : `${Math.round(savedGrams)} g`} />
      </section>
      <p className="-mt-2 px-1 text-xs text-muted-foreground">
        Food saved = how much less you left than the average Koufu plate ({Math.round(campusAvg)}% left).
      </p>

      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/8">
        <h2 className="flex items-center gap-2 font-bold">
          <Users className="size-4 text-primary" /> Koufu this week
        </h2>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="font-heading text-xl font-extrabold tabular">{p.week.scans.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">plates scanned</p>
          </div>
          <div>
            <p className="font-heading text-xl font-extrabold tabular">{Math.round(p.week.fitRate)}%</p>
            <p className="text-xs text-muted-foreground">fit plates</p>
          </div>
          <div>
            <p className="font-heading text-xl font-extrabold tabular text-emerald-700">
              {p.week.downPct > 0 ? `−${p.week.downPct}%` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">waste per plate vs launch</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-card ring-1 ring-foreground/8">
        <h2 className="border-b px-4 py-3 font-bold">Recent scans</h2>
        {!p.hasHistory ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No scans yet. Order a meal to start earning!</p>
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
                        <p className="flex items-center justify-end gap-0.5 text-[11px] text-muted-foreground">
                          {fit ? <><Target className="size-3" /> Fit bonus</> : <><BadgeCheck className="size-3" /> Verified</>}
                        </p>
                      </>
                    ) : (
                      <p className="flex items-center gap-1 text-xs font-medium text-amber-700">
                        <ShieldAlert className="size-3.5" /> Unverified
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-dashed p-4">
        <h2 className="font-bold">How points work</h2>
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
    <div className="rounded-2xl bg-card p-3 ring-1 ring-foreground/8">
      <Icon className="size-4 text-primary" />
      <p className="mt-1.5 font-heading text-lg font-extrabold leading-tight tabular">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}
