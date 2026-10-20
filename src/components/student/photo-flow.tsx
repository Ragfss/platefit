"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, Nfc, RefreshCw, RotateCcw, ScanLine, Sparkles, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { COMPONENT_LABELS, POINTS_RULES, type Component } from "@/config/koufu";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { CameraCapture, type CapturedPhoto } from "./camera-capture";
import { ConfirmDialog } from "./confirm-dialog";
import { QuickMealPicker, type PickerCanteen } from "./quick-meal-picker";

type Item = { component: Component; percentRemaining: number; note?: string };
export type ScanResult = {
  percentRemaining: number;
  summary: string;
  items: Item[];
  confidence: string;
  method: string;
};
type ErrorState = { code: string; message: string };

type State =
  | { step: "capture" }
  | { step: "pick"; photo: CapturedPhoto }
  | { step: "analyzing"; photo: CapturedPhoto }
  | { step: "error"; photo: CapturedPhoto; error: ErrorState }
  | { step: "result"; photo?: CapturedPhoto; result: ScanResult };

const CLIENT_TIMEOUT_MS = 55_000;
const OFFLINE_CODES = new Set(["NO_API_KEY", "TIMEOUT", "UPSTREAM", "RATE_LIMITED", "NETWORK", "BAD_OUTPUT"]);

/**
 * Snap → (pick the meal, if there's no order yet) → AI analysis → result.
 * Without an `orderId` the camera still opens straight away; the meal is asked for after the photo.
 */
export function PhotoFlow({
  orderId: initialOrderId,
  existing,
  canteens,
}: {
  orderId: string | null;
  existing: ScanResult | null;
  canteens?: PickerCanteen[];
}) {
  const router = useRouter();
  const [orderId, setOrderId] = useState(initialOrderId);
  const [state, setState] = useState<State>(existing ? { step: "result", result: existing } : { step: "capture" });
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [retakeOpen, setRetakeOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  function onCapture(photo: CapturedPhoto) {
    if (orderId) analyze(photo, orderId);
    else setState({ step: "pick", photo });
  }

  async function pickMeal(photo: CapturedPhoto, stallSlug: string, dishSlug: string) {
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stallSlug, dishSlug, portion: "REGULAR", options: [] }),
      });
      if (!res.ok) throw new Error();
      const { id } = await res.json();
      setOrderId(id);
      // Point the URL at the new order without remounting, so the photo stays on screen.
      window.history.replaceState(null, "", `/scan?order=${id}`);
      analyze(photo, id, { refresh: false });
    } catch {
      toast.error("Couldn't save your meal. Please try again.");
    }
  }

  async function analyze(photo: CapturedPhoto, id = orderId, { refresh = true } = {}) {
    if (!id) return setState({ step: "pick", photo });
    setState({ step: "analyzing", photo });
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const timer = setTimeout(() => ctrl.abort("timeout"), CLIENT_TIMEOUT_MS);
    try {
      const res = await fetch(`/api/orders/${id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: photo.base64, mediaType: photo.mediaType }),
        signal: ctrl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState({
          step: "error",
          photo,
          error: { code: data.error ?? "UPSTREAM", message: data.message ?? "Something went wrong." },
        });
        return;
      }
      setState({ step: "result", photo, result: data });
      if (refresh) router.refresh();
    } catch {
      if (ctrl.signal.reason === "cancelled") return;
      setState({
        step: "error",
        photo,
        error:
          ctrl.signal.reason === "timeout"
            ? { code: "TIMEOUT", message: "The analysis took too long." }
            : { code: "NETWORK", message: "Couldn't connect. Check your internet connection." },
      });
    } finally {
      clearTimeout(timer);
    }
  }

  function cancel() {
    abortRef.current?.abort("cancelled");
    setState({ step: "capture" });
  }

  async function submitFallback(percent: number) {
    const res = await fetch(`/api/orders/${orderId}/estimate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ percentRemaining: percent }),
    });
    if (res.ok) {
      setFallbackOpen(false);
      setState({ step: "result", photo: state.step === "error" ? state.photo : undefined, result: await res.json() });
      router.refresh();
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      {state.step === "capture" && (
        <>
          <div>
            <h1 className="text-title">Snap your plate</h1>
            <p className="mt-1 text-body text-muted-foreground">
              Take a photo of what&apos;s left after eating. AI estimates the leftovers, then the smart bin
              cross-checks them.
            </p>
          </div>
          <CameraCapture onCapture={onCapture} />
        </>
      )}

      {state.step === "pick" && canteens && (
        <>
          <PhotoFrame src={state.photo.previewUrl} />
          <QuickMealPicker canteens={canteens} onPick={(stall, dish) => pickMeal(state.photo, stall, dish)} />
          <Button variant="ghost" size="lg" onClick={() => setState({ step: "capture" })}>
            <RotateCcw /> Retake photo
          </Button>
        </>
      )}

      {state.step === "analyzing" && <Analyzing photo={state.photo} onCancel={cancel} />}

      {state.step === "error" && (
        <>
          <PhotoFrame src={state.photo.previewUrl} dim />
          <div className="surface p-4" role="alert">
            <p className="text-subtitle">
              {state.error.code === "NOT_A_PLATE" ? "Hmm, we can't see a plate" : "Couldn't read that photo"}
            </p>
            <p className="mt-1 text-body text-muted-foreground">{state.error.message}</p>
            <div className="mt-4 grid gap-2">
              {state.error.code !== "NOT_A_PLATE" && (
                <Button size="xl" onClick={() => analyze(state.photo)}>
                  <RefreshCw /> Try again
                </Button>
              )}
              <Button
                size="xl"
                variant={state.error.code === "NOT_A_PLATE" ? "default" : "outline"}
                onClick={() => setState({ step: "capture" })}
              >
                <RotateCcw /> Retake photo
              </Button>
              {OFFLINE_CODES.has(state.error.code) && (
                <Button
                  variant="ghost"
                  size="lg"
                  className="h-auto min-h-11 py-2 whitespace-normal text-muted-foreground"
                  onClick={() => setFallbackOpen(true)}
                >
                  <WifiOff /> Use offline demo estimate
                </Button>
              )}
            </div>
          </div>
        </>
      )}

      {state.step === "result" && (
        <>
          <section className="flex items-center gap-3" role="status">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-raised)] pf-pop">
              <Check className="size-6" strokeWidth={3} aria-hidden />
            </span>
            <div>
              <h1 className="text-title">Plate scanned</h1>
              <p className="text-caption text-muted-foreground">Here&apos;s what the AI sees on your plate.</p>
            </div>
          </section>
          {state.photo && <PhotoFrame src={state.photo.previewUrl} />}
          <ResultCard result={state.result} />
          <div className="flex items-center gap-3 rounded-[var(--radius-card)] bg-secondary p-4 text-secondary-foreground">
            <Nfc className="size-6 shrink-0" aria-hidden />
            <p className="text-body">
              <span className="font-semibold">Up next: tap the smart bin</span> to claim{" "}
              <span className="font-numeric font-bold">+{POINTS_RULES.scanPoints}</span> points
              {Math.round(state.result.percentRemaining) < POINTS_RULES.fitThresholdPercent && (
                <>
                  {" "}
                  plus a <span className="font-numeric font-bold">+{POINTS_RULES.fitBonusPoints}</span> fit bonus
                </>
              )}
              .
            </p>
          </div>
          <div className="mt-auto grid gap-2 pt-2">
            <Button size="xl" onClick={() => router.push(`/orders/${orderId}/bin`)}>
              Continue to smart bin <ArrowRight />
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setRetakeOpen(true)}>
              <RotateCcw /> Retake photo
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={retakeOpen}
        onOpenChange={setRetakeOpen}
        title="Retake your plate photo?"
        description="This scan will be replaced by the new photo's result."
        confirmLabel="Retake"
        cancelLabel="Keep this one"
        onConfirm={() => {
          setRetakeOpen(false);
          setState({ step: "capture" });
        }}
      />

      <FallbackDialog open={fallbackOpen} onOpenChange={setFallbackOpen} onSubmit={submitFallback} />
    </div>
  );
}

function PhotoFrame({ src, dim = false }: { src: string; dim?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
    <img
      src={src}
      alt="Your plate"
      className={cn("aspect-[4/3] w-full rounded-2xl object-cover ring-1 ring-foreground/10", dim && "opacity-60 grayscale")}
    />
  );
}

function Analyzing({ photo, onCancel }: { photo: CapturedPhoto; onCancel: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const message =
    seconds < 20 ? "Analysing your plate…" : "Taking longer than usual — the network may be slow.";
  const stage =
    seconds < 4 ? "Uploading photo" : seconds < 9 ? "Spotting each food on the plate" : "Estimating what's left";
  // Eases towards 95% over the typical 10–20 s; it's an estimate, not real progress.
  const progress = Math.min(95, 100 * (1 - Math.exp(-seconds / 9)));

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl">
        <PhotoFrame src={photo.previewUrl} />
        <div className="absolute inset-0 bg-gradient-to-b from-primary/0 via-primary/10 to-primary/0" />
        <div className="pf-scanline absolute inset-x-0 h-1/3 bg-gradient-to-b from-transparent via-emerald-300/50 to-transparent" />
      </div>
      <div className="surface flex flex-col gap-3 p-4" role="status" aria-live="polite">
        <span className="inline-flex items-center gap-2 text-subtitle">
          <Loader2 className="size-5 animate-spin text-primary" aria-hidden /> {message}
        </span>
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-[width] duration-1000 ease-linear" style={{ width: `${progress}%` }} />
        </div>
        <span className="flex items-center justify-between gap-2 text-caption text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ScanLine className="size-3.5" aria-hidden /> {stage}…
          </span>
          <span>Usually 10–20 s</span>
        </span>
      </div>
      {seconds >= 12 && (
        <Button variant="ghost" size="lg" onClick={onCancel}>
          Cancel and retake
        </Button>
      )}
    </>
  );
}

export function ResultCard({ result }: { result: ScanResult }) {
  const pct = Math.round(result.percentRemaining);
  const tone = pct < 10 ? "text-emerald-600" : pct < 30 ? "text-amber-600" : "text-orange-600";
  return (
    <div className="surface p-4">
      <div className="flex items-center gap-4">
        <Ring value={pct} className={tone} />
        <div className="flex-1">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Sparkles className="size-3.5 text-primary" />
            {result.method === "AI" ? "AI plate read-out" : "Offline demo estimate"}
          </p>
          <p className="mt-1 font-semibold leading-snug">{result.summary}</p>
          {result.method === "AI" && (
            <p className="mt-1 text-xs text-muted-foreground">Confidence: {result.confidence}</p>
          )}
        </div>
      </div>
      {result.items.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2.5 border-t pt-3">
          {result.items.map((i) => (
            <li key={i.component}>
              <div className="flex justify-between text-sm">
                <span className="font-medium">{COMPONENT_LABELS[i.component]}</span>
                <span className="tabular text-muted-foreground">{Math.round(i.percentRemaining)}% left</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary/70"
                  style={{ width: `${Math.max(2, Math.round(i.percentRemaining))}%` }}
                />
              </div>
              {i.note && <p className="mt-0.5 text-xs text-muted-foreground">{i.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Ring({ value, className }: { value: number; className?: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn("relative grid size-20 shrink-0 place-items-center", className)}>
      <svg viewBox="0 0 72 72" className="absolute inset-0 -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" stroke="currentColor" strokeOpacity={0.15} strokeWidth={7} />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
        />
      </svg>
      <span className="text-center leading-none">
        <span className="block font-heading text-xl font-black tabular">{value}%</span>
        <span className="text-[10px] font-semibold text-muted-foreground">left</span>
      </span>
    </div>
  );
}

function FallbackDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSubmit: (pct: number) => Promise<void>;
}) {
  const [pct, setPct] = useState(20);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Offline demo estimate</DialogTitle>
        <DialogDescription>
          For the showcase only: if the AI service can&apos;t be reached, enter roughly how much food is left so the
          rest of the flow can be shown. The scan is marked as an offline estimate.
        </DialogDescription>
        <label className="flex flex-col gap-2 text-sm font-medium">
          About {pct}% of the meal left
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={pct}
            onChange={(e) => setPct(Number(e.target.value))}
            className="accent-primary"
          />
        </label>
        <Button
          size="lg"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onSubmit(pct);
            setBusy(false);
          }}
        >
          {busy ? <Loader2 className="animate-spin" /> : null} Use this estimate
        </Button>
      </DialogContent>
    </Dialog>
  );
}
