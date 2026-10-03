"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Loader2, Minus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  PORTIONS,
  dishPrice,
  formatPrice,
  servedComponents,
  type Dish,
  type Portion,
  type Stall,
} from "@/config/koufu";
import { cn } from "@/lib/utils";

export function DishMenu({ stall, typicalLeftover }: { stall: Stall; typicalLeftover: Record<string, number> }) {
  const [selected, setSelected] = useState<Dish | null>(null);

  return (
    <>
      <ul className="-mt-3 flex flex-col gap-2.5 rounded-t-3xl bg-background px-4 pt-5 pb-6">
        {stall.dishes.map((dish) => (
          <li key={dish.slug}>
            <button
              onClick={() => setSelected(dish)}
              className="flex w-full items-center gap-3.5 rounded-2xl bg-card p-3 text-left ring-1 ring-foreground/8 transition hover:shadow-md active:scale-[0.99]"
            >
              <span className="grid size-[72px] shrink-0 place-items-center rounded-xl bg-muted text-4xl">{dish.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate font-bold">{dish.name}</span>
                  {dish.popular && (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                      <Flame className="size-3" /> Popular
                    </span>
                  )}
                </span>
                <span className="line-clamp-2 text-sm text-muted-foreground">{dish.description}</span>
                <span className="mt-1 block font-semibold text-primary">{formatPrice(dish.priceCents)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        {selected && (
          <DishSheet
            key={selected.slug}
            stallSlug={stall.slug}
            dish={selected}
            typicalLeftover={typicalLeftover}
          />
        )}
      </Dialog>
    </>
  );
}

function DishSheet({
  stallSlug,
  dish,
  typicalLeftover,
}: {
  stallSlug: string;
  dish: Dish;
  typicalLeftover: Record<string, number>;
}) {
  const router = useRouter();
  const [portion, setPortion] = useState<Portion>("REGULAR");
  const [options, setOptions] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const price = dishPrice(dish, portion);
  const leftover = typicalLeftover[`${dish.slug}:${portion}`];

  async function placeOrder() {
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stallSlug, dishSlug: dish.slug, portion, options }),
      });
      if (!res.ok) throw new Error();
      const { id } = await res.json();
      router.push(`/orders/${id}`);
    } catch {
      toast.error("Couldn't place your order. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <DialogContent
      className="top-auto bottom-0 max-h-[92dvh] translate-y-0 gap-0 overflow-y-auto rounded-t-3xl rounded-b-none p-0 sm:top-1/2 sm:bottom-auto sm:max-w-md sm:-translate-y-1/2 sm:rounded-3xl max-w-md! w-full data-open:slide-in-from-bottom-8 sm:data-open:slide-in-from-bottom-0"
    >
      <div className="grid h-36 place-items-center bg-gradient-to-b from-muted to-background text-7xl">{dish.emoji}</div>
      <div className="flex flex-col gap-5 px-5 pb-5">
        <div>
          <DialogTitle className="font-heading text-xl font-extrabold">{dish.name}</DialogTitle>
          <DialogDescription className="mt-1">{dish.description}</DialogDescription>
        </div>

        <section>
          <h3 className="mb-2 text-sm font-bold">Portion size</h3>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Portion size">
            {(Object.keys(PORTIONS) as Portion[]).map((p) => {
              const grams = Object.values(servedComponents(dish, p, [])).reduce((s, g) => s + (g ?? 0), 0);
              const delta = PORTIONS[p].priceDeltaCents;
              const active = portion === p;
              return (
                <button
                  key={p}
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPortion(p)}
                  className={cn(
                    "flex flex-col items-center rounded-xl border-2 px-2 py-2.5 transition",
                    active ? "border-primary bg-primary/5" : "border-border hover:border-primary/40",
                  )}
                >
                  <span className={cn("font-bold", active && "text-primary")}>{PORTIONS[p].label}</span>
                  <span className="text-xs text-muted-foreground">~{Math.round(grams / 10) * 10} g</span>
                  <span className="mt-0.5 text-xs font-semibold">
                    {delta === 0 ? "—" : `${delta > 0 ? "+" : "−"}${formatPrice(Math.abs(delta))}`}
                  </span>
                </button>
              );
            })}
          </div>
          {leftover !== undefined && (
            <p className="mt-2 text-xs text-muted-foreground">
              Students usually leave about <span className="font-semibold text-foreground">{leftover}%</span> of a{" "}
              {PORTIONS[portion].label.toLowerCase()} here.
            </p>
          )}
        </section>

        {dish.options && dish.options.length > 0 && (
          <section>
            <h3 className="mb-1 text-sm font-bold">Preferences</h3>
            <ul className="divide-y rounded-xl border">
              {dish.options.map((o) => {
                const on = options.includes(o.id);
                return (
                  <li key={o.id}>
                    <label className="flex cursor-pointer items-center justify-between px-3.5 py-3">
                      <span className="flex items-center gap-2 text-sm font-medium">
                        <Minus className="size-3.5 text-muted-foreground" />
                        {o.label}
                      </span>
                      <Switch
                        checked={on}
                        onCheckedChange={(v) =>
                          setOptions((cur) => (v ? [...cur, o.id] : cur.filter((x) => x !== o.id)))
                        }
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <Button size="xl" className="w-full justify-between" onClick={placeOrder} disabled={submitting}>
          <span>{submitting ? "Placing order…" : "Place order"}</span>
          {submitting ? <Loader2 className="animate-spin" /> : <span>{formatPrice(price)}</span>}
        </Button>
      </div>
    </DialogContent>
  );
}
