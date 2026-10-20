"use client";

/**
 * Smart-bin interaction. The proximity detection (BLE/RFID/NFC) and the load-cell reading are
 * SIMULATED: timings below fake the search → detect → weigh sequence, and the weight comes from
 * the server (see simulateBinWeight in src/lib/waste.ts).
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, Bluetooth, ChevronDown, Scale, ShieldAlert, Smartphone, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { POINTS_RULES } from "@/config/koufu";
import { cn } from "@/lib/utils";

export type MatchResult = {
  binId: string;
  binLabel: string;
  weightGrams: number;
  photoPercent: number;
  binPercent: number;
  discrepancy: number;
  verified: boolean;
  points: { type: string; points: number }[];
};

type Phase = "ready" | "searching" | "detected" | "weighing" | "result";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function BinFlow({ orderId, existing }: { orderId: string; existing: MatchResult | null }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(existing ? "result" : "ready");
  const [result, setResult] = useState<MatchResult | null>(existing);
  const [forceMismatch, setForceMismatch] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  async function connect() {
    setPhase("searching");
    try {
      const [res] = await Promise.all([
        fetch(`/api/orders/${orderId}/bin`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ forceMismatch }),
        }),
        wait(2200),
      ]);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Bin connection failed");
      const data: MatchResult = await res.json();
      setResult(data);
      setPhase("detected");
      await wait(1400);
      setPhase("weighing");
      await wait(2400);
      setPhase("result");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Bin connection failed");
      setPhase("ready");
    }
  }

  if (phase === "result" && result) return <ResultView result={result} />;

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div>
        <h1 className="font-heading text-xl font-extrabold">Return your tray</h1>
        <p className="text-sm text-muted-foreground">
          Hold your phone near the smart bin at the tray return, then scrape your leftovers in.
        </p>
      </div>

      <Radar phase={phase} result={result} />

      {phase === "ready" && (
        <div className="mt-auto flex flex-col gap-3">
          <Button size="xl" className="w-full" onClick={connect}>
            <Smartphone /> I&apos;m at the bin — connect
          </Button>
          <button
            className="mx-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setShowDemo((s) => !s)}
          >
            Demo controls <ChevronDown className={cn("size-3.5 transition", showDemo && "rotate-180")} />
          </button>
          {showDemo && (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-dashed p-3 text-sm">
              <span>
                <span className="block font-medium">Simulate a mismatch</span>
                <span className="block text-xs text-muted-foreground">
                  Bin weight won&apos;t agree with the photo, to show anti-cheating verification
                </span>
              </span>
              <Switch checked={forceMismatch} onCheckedChange={setForceMismatch} />
            </label>
          )}
        </div>
      )}
    </div>
  );
}

function Radar({ phase, result }: { phase: Phase; result: MatchResult | null }) {
  const searching = phase === "searching";
  const detected = phase === "detected" || phase === "weighing";
  return (
    <div className="relative flex aspect-square w-full max-w-[320px] flex-col items-center justify-center self-center">
      {(searching || phase === "ready") && (
        <>
          <span className={cn("absolute size-28 rounded-full bg-primary/25", searching && "pf-ring")} />
          <span
            className={cn("absolute size-28 rounded-full bg-primary/20", searching && "pf-ring")}
            style={{ animationDelay: "0.7s" }}
          />
          <span
            className={cn("absolute size-28 rounded-full bg-primary/15", searching && "pf-ring")}
            style={{ animationDelay: "1.4s" }}
          />
        </>
      )}
      <span
        className={cn(
          "relative grid size-28 place-items-center rounded-full shadow-xl transition-colors",
          detected ? "bg-emerald-600 text-white" : "bg-primary text-primary-foreground",
        )}
      >
        {phase === "weighing" ? <Scale className="size-11" /> : detected ? <Trash2 className="size-11" /> : <Bluetooth className="size-11" />}
      </span>
      <div className="relative mt-6 min-h-16 text-center" role="status" aria-live="polite">
        {phase === "ready" && <p className="text-sm text-muted-foreground">Bluetooth / RFID proximity (simulated)</p>}
        {searching && <p className="font-semibold">Searching for nearby bin…</p>}
        {phase === "detected" && result && (
          <>
            <p className="font-bold text-emerald-700">
              Bin #{result.binId.slice(-2)} detected
            </p>
            <p className="text-sm text-muted-foreground">
              {result.binLabel} · signal strong · paired with your order
            </p>
          </>
        )}
        {phase === "weighing" && result && <WeightCounter target={result.weightGrams} />}
      </div>
    </div>
  );
}

function WeightCounter({ target }: { target: number }) {
  const [value, setValue] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    let raf = 0;
    const tick = (t: number) => {
      start.current ??= t;
      const p = Math.min(1, (t - start.current) / 1800);
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return (
    <>
      <p className="text-sm text-muted-foreground">Weighing leftovers…</p>
      <p className="font-heading text-4xl font-black tabular">
        {value.toFixed(0)}
        <span className="ml-1 text-lg font-bold text-muted-foreground">g</span>
      </p>
    </>
  );
}

function ResultView({ result }: { result: MatchResult }) {
  const total = result.points.reduce((s, p) => s + p.points, 0);
  const fit = result.points.some((p) => p.type === "FIT_BONUS");
  return (
    <div className="flex flex-1 flex-col gap-4">
      <section className="flex flex-col items-center text-center">
        <span
          className={cn(
            "grid size-20 place-items-center rounded-full animate-in zoom-in-50 duration-500",
            result.verified ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600",
          )}
        >
          {result.verified ? <BadgeCheck className="size-11" /> : <ShieldAlert className="size-11" />}
        </span>
        <h1 className="mt-3 font-heading text-2xl font-extrabold">
          {result.verified ? "Match confirmed" : "Couldn't verify this scan"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {result.verified
            ? "Your photo and the bin weight agree."
            : "Your photo and the bin weight don't agree, so no points this time."}
        </p>
      </section>

      <section className="grid grid-cols-2 gap-2.5">
        <Stat label="Photo estimate" value={`${Math.round(result.photoPercent)}%`} sub="left on plate" />
        <Stat label={`Bin #${result.binId.slice(-2)} weight`} value={`${Math.round(result.weightGrams)} g`} sub={`≈ ${Math.round(result.binPercent)}% of portion`} />
      </section>
      <p className="-mt-1 text-center text-xs text-muted-foreground">
        Difference {result.discrepancy.toFixed(0)} pts · verified if within {POINTS_RULES.verifyTolerancePercent} pts
      </p>

      {result.verified ? (
        <section className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-emerald-600 to-green-800 p-4 text-white shadow-[var(--shadow-raised)] animate-in fade-in slide-in-from-bottom-4 duration-500">
          <Burst />
          <p className="flex items-center gap-1.5 text-sm font-semibold opacity-90">
            <Sparkles className="size-4 fill-amber-300 text-amber-300" /> Points earned
          </p>
          <PointsCountUp value={total} />
          <ul className="mt-2 space-y-1 text-sm">
            {result.points.map((p) => (
              <li key={p.type} className="flex justify-between">
                <span>{p.type === "SCAN" ? "Scan points" : "Fit bonus — under 10% left!"}</span>
                <span className="font-semibold tabular">+{p.points}</span>
              </li>
            ))}
          </ul>
          {!fit && (
            <p className="mt-2 text-xs opacity-85">
              Leave under {POINTS_RULES.fitThresholdPercent}% next time for a +{POINTS_RULES.fitBonusPoints} fit bonus.
            </p>
          )}
        </section>
      ) : (
        <section className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          Unverified scans are logged for the stall but don&apos;t earn points. This stops people photographing a clean
          plate and dumping food separately.
        </section>
      )}

      <div className="mt-auto grid gap-2 pt-2">
        <Link href="/points" className={cn(buttonVariants({ size: "xl" }), "w-full")}>
          View my points
        </Link>
        <Link href="/order" className={cn(buttonVariants({ size: "lg", variant: "ghost" }), "w-full")}>
          Order again
        </Link>
      </div>
    </div>
  );
}

/** Counts up to the points total so the reward lands as a moment, not just a number. */
function PointsCountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setTimeout(() => setShown(value), 0);
      return () => clearTimeout(t);
    }
    let raf = 0;
    let start: number | null = null;
    const tick = (t: number) => {
      start ??= t;
      const p = Math.min(1, (t - start - 300) / 900);
      setShown(Math.round(value * (p <= 0 ? 0 : 1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <p className="font-numeric text-display" aria-label={`${value} points earned`}>
      +{shown}
    </p>
  );
}

const BURST = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return { dx: `${Math.cos(a) * 90}px`, dy: `${Math.sin(a) * 60}px`, delay: `${0.25 + (i % 3) * 0.06}s` };
});

function Burst() {
  return (
    <span className="pointer-events-none absolute top-10 left-16" aria-hidden>
      {BURST.map((b, i) => (
        <span
          key={i}
          className="pf-burst absolute size-2 rounded-full bg-amber-300"
          style={{ "--dx": b.dx, "--dy": b.dy, animationDelay: b.delay } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="surface p-3.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="font-numeric text-stat">{value}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
