"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, MapPin, Navigation } from "lucide-react";
import { distanceMetres, formatDistance, type FoodCourt } from "@/config/food-courts";
import { queryPermission, requestPosition, type Coords } from "@/lib/profile-client";
import { cn } from "@/lib/utils";

export type CanteenView = FoodCourt & { stallCount: number; fromCents: number | null; stallEmojis: string[] };

/**
 * Canteens to order from. If location is already allowed (onboarding or map), they're sorted by distance;
 * this screen never asks for permission itself — the map does that, with context.
 */
export function CanteenList({ canteens }: { canteens: CanteenView[] }) {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queryPermission("geolocation").then(async (p) => {
      if (p !== "granted" || cancelled) return;
      setLocating(true);
      const pos = await requestPosition().catch(() => null);
      if (cancelled) return;
      setCoords(pos);
      setLocating(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const list = useMemo(() => {
    const withDist = canteens.map((c) => ({ ...c, distance: coords ? distanceMetres(coords, c) : null }));
    // Open canteens first, then by distance when known.
    return withDist.sort(
      (a, b) =>
        Number(b.stallCount > 0) - Number(a.stallCount > 0) ||
        (a.distance !== null && b.distance !== null ? a.distance - b.distance : 0),
    );
  }, [canteens, coords]);
  const nearestId = coords ? list.find((c) => c.stallCount > 0 && c.distance! < 5000)?.id : undefined;

  return (
    <ul className="flex flex-col gap-4">
      {list.map((c) => {
        const open = c.stallCount > 0;
        const body = (
          <>
            <span
              className={cn(
                "relative grid h-24 place-items-center overflow-hidden rounded-t-[var(--radius-card)] bg-gradient-to-br text-5xl",
                c.gradient,
                !open && "grayscale",
              )}
            >
              <span className="absolute inset-0 bg-black/10" aria-hidden />
              <span className="relative flex gap-2 drop-shadow-md" aria-hidden>
                {c.stallEmojis.length ? c.stallEmojis.slice(0, 4).map((e, i) => <span key={i}>{e}</span>) : c.emoji}
              </span>
              {c.id === nearestId && (
                <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-caption font-bold text-primary shadow-sm">
                  <Navigation className="size-3 fill-current" aria-hidden /> Nearest
                </span>
              )}
            </span>
            <span className="flex items-center gap-3 p-4">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-subtitle">{c.name}</span>
                <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-caption text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" aria-hidden />
                    {locating ? (
                      <span className="inline-block h-3 w-20 animate-pulse rounded bg-muted" />
                    ) : c.distance !== null && c.distance < 5000 ? (
                      formatDistance(c.distance)
                    ) : (
                      c.area
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" aria-hidden /> {c.hours}
                  </span>
                </span>
                <span className="mt-1 block text-body font-medium">
                  {open ? `${c.stallCount} stalls · from S$${((c.fromCents ?? 0) / 100).toFixed(2)}` : "Coming soon"}
                </span>
              </span>
              {open && <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
            </span>
          </>
        );
        return (
          <li key={c.id}>
            {open ? (
              <Link
                href={`/order/${c.id}`}
                className="surface flex flex-col transition hover:shadow-md active:scale-[0.99]"
                aria-label={`${c.name}, ${c.stallCount} stalls`}
              >
                {body}
              </Link>
            ) : (
              <div className="surface flex flex-col opacity-70" aria-disabled>
                {body}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
