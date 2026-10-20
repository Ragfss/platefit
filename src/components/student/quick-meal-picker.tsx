"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Loader2, ScanLine } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export type PickerCanteen = {
  id: string;
  name: string;
  stalls: {
    slug: string;
    name: string;
    emoji: string;
    dishes: { slug: string; name: string; emoji: string; price: string }[];
  }[];
};

/**
 * For meals bought at the counter instead of in the app: pick what you ate so the AI knows what was
 * served, then scan. Logs a regular-portion order behind the scenes.
 * With `onPick`, the parent handles the chosen dish instead (used after the photo is already taken).
 */
export function QuickMealPicker({
  canteens,
  onPick,
}: {
  canteens: PickerCanteen[];
  onPick?: (stallSlug: string, dishSlug: string) => Promise<void>;
}) {
  const router = useRouter();
  const [canteenId, setCanteenId] = useState<string | undefined>(canteens[0]?.id);
  const canteen = canteens.find((c) => c.id === canteenId) ?? canteens[0];
  const [stallSlug, setStallSlug] = useState<string | undefined>(canteen?.stalls[0]?.slug);
  const stall = canteen?.stalls.find((s) => s.slug === stallSlug) ?? canteen?.stalls[0];
  const [busy, setBusy] = useState<string | null>(null);

  async function start(dishSlug: string) {
    if (!stall) return;
    setBusy(dishSlug);
    if (onPick) {
      await onPick(stall.slug, dishSlug);
      setBusy(null);
      return;
    }
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stallSlug: stall.slug, dishSlug, portion: "REGULAR", options: [] }),
      });
      if (!res.ok) throw new Error();
      const { id } = await res.json();
      router.push(`/scan?order=${id}`);
      router.refresh();
    } catch {
      toast.error("Couldn't start the scan. Please try again.");
      setBusy(null);
    }
  }

  return (
    <section className="surface flex flex-col gap-4 p-4">
      <div>
        <h2 className="text-subtitle">What did you eat?</h2>
        <p className="text-caption text-muted-foreground">So the AI knows what was on your plate to begin with.</p>
      </div>

      <Chips
        label="Canteen"
        items={canteens.map((c) => ({ id: c.id, label: c.name }))}
        value={canteen?.id}
        onChange={(id) => {
          setCanteenId(id);
          setStallSlug(canteens.find((c) => c.id === id)?.stalls[0]?.slug);
        }}
      />
      <Chips
        label="Stall"
        items={(canteen?.stalls ?? []).map((s) => ({ id: s.slug, label: `${s.emoji} ${s.name}` }))}
        value={stall?.slug}
        onChange={setStallSlug}
      />

      <ul className="flex flex-col divide-y rounded-xl border" aria-label="Dish">
        {stall?.dishes.map((d) => (
          <li key={d.slug}>
            <button
              onClick={() => start(d.slug)}
              disabled={busy !== null}
              className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-muted disabled:opacity-60"
            >
              <span className="text-2xl" aria-hidden>
                {d.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold">{d.name}</span>
                <span className="block text-caption text-muted-foreground">{d.price}</span>
              </span>
              {busy === d.slug ? (
                <Loader2 className="size-5 animate-spin text-primary" aria-label="Starting scan" />
              ) : (
                <span className="inline-flex items-center gap-1 text-caption font-bold text-primary">
                  <ScanLine className="size-4" aria-hidden /> {onPick ? "This one" : "Scan"}{" "}
                  <ChevronRight className="size-4" aria-hidden />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Chips({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: { id: string; label: string }[];
  value: string | undefined;
  onChange: (id: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
      <span className="text-caption font-semibold text-muted-foreground">{label}</span>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {items.map((i) => (
          <button
            key={i.id}
            role="radio"
            aria-checked={i.id === value}
            onClick={() => onChange(i.id)}
            className={cn(
              "min-h-11 shrink-0 rounded-full border-2 px-3.5 text-body font-semibold transition",
              i.id === value
                ? "border-primary bg-secondary text-secondary-foreground"
                : "border-border text-muted-foreground hover:border-primary/40",
            )}
          >
            {i.label}
          </button>
        ))}
      </div>
    </div>
  );
}
