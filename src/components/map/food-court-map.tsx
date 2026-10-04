"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ChevronRight, Clock, Loader2, LocateFixed, MapPin, MapPinOff, Navigation, RefreshCw, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { FOOD_COURTS, NTU_CENTER, distanceMetres, formatDistance, type FoodCourt } from "@/config/food-courts";
import { stallsAt } from "@/config/koufu";
import {
  getLocationChoice,
  queryPermission,
  requestPosition,
  setLocationChoice,
  type Coords,
} from "@/lib/profile-client";
import { cn } from "@/lib/utils";
import { MapSkeleton } from "./map-skeleton";

/** Farther than this from campus, distances aren't useful, so we keep the map on NTU. */
const FAR_FROM_CAMPUS_M = 5_000;

type LocStatus = "checking" | "ask" | "locating" | "on" | "denied" | "dismissed" | "unavailable";

export function FoodCourtMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tilesRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const youRef = useRef<L.CircleMarker | null>(null);

  const [tiles, setTiles] = useState<"loading" | "ok" | "error">("loading");
  const [status, setStatus] = useState<LocStatus>("checking");
  const [coords, setCoords] = useState<Coords | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Courts with distances (when known), nearest first; default config order otherwise.
  const courts = useMemo(() => {
    const list = FOOD_COURTS.map((c) => ({ ...c, distance: coords ? distanceMetres(coords, c) : null }));
    if (coords) list.sort((a, b) => a.distance! - b.distance!);
    return list;
  }, [coords]);
  const nearFar = coords ? (courts[0]?.distance ?? Infinity) > FAR_FROM_CAMPUS_M : false;
  const nearestId = coords && !nearFar ? courts[0]?.id : null;
  const selected = courts.find((c) => c.id === selectedId) ?? null;

  const locate = useCallback(async () => {
    setStatus("locating");
    try {
      const pos = await requestPosition();
      setCoords(pos);
      setStatus("on");
      setLocationChoice("granted");
    } catch (reason) {
      setStatus(reason === "denied" ? "denied" : "unavailable");
      if (reason === "denied") setLocationChoice("denied");
    }
  }, []);

  // Decide whether to locate straight away or explain first (contextual permission request).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const perm = await queryPermission("geolocation");
      if (cancelled) return;
      if (perm === "granted") return locate();
      if (perm === "denied") return setStatus("denied");
      const prior = getLocationChoice();
      if (perm === null && prior === "granted") return locate();
      setStatus(prior === "skipped" || prior === "denied" ? "dismissed" : "ask");
    })();
    return () => {
      cancelled = true;
    };
  }, [locate]);

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [NTU_CENTER.lat, NTU_CENTER.lng],
      zoom: NTU_CENTER.zoom,
      zoomControl: false,
      attributionControl: false,
    });
    L.control.zoom({ position: "topright" }).addTo(map);
    const layer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
    let errors = 0;
    layer.on("load", () => setTiles("ok"));
    layer.on("tileerror", () => {
      errors++;
      if (errors >= 4) setTiles((t) => (t === "ok" ? t : "error"));
    });
    layer.addTo(map);
    map.on("click", () => setSelectedId(null));
    mapRef.current = map;
    tilesRef.current = layer;
    const markers = markersRef.current;
    return () => {
      map.remove();
      mapRef.current = null;
      markers.clear();
      youRef.current = null;
    };
  }, []);

  // Food court markers (re-rendered when selection / nearest changes).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const c of FOOD_COURTS) {
      const icon = markerIcon(c, { selected: c.id === selectedId, nearest: c.id === nearestId });
      let marker = markersRef.current.get(c.id);
      if (!marker) {
        marker = L.marker([c.lat, c.lng], { icon, keyboard: true, title: c.name, riseOnHover: true })
          .on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            setSelectedId(c.id);
          })
          .addTo(map);
        markersRef.current.set(c.id, marker);
      } else {
        marker.setIcon(icon);
      }
      marker.setZIndexOffset(c.id === selectedId ? 1000 : c.id === nearestId ? 500 : 0);
    }
  }, [selectedId, nearestId]);

  // "You are here" dot, and frame the user + nearby food courts once we know where they are.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !coords) return;
    if (!youRef.current) {
      youRef.current = L.circleMarker([coords.lat, coords.lng], {
        radius: 8,
        color: "#fff",
        weight: 3,
        fillColor: "#2563eb",
        fillOpacity: 1,
      })
        .bindTooltip("You are here")
        .addTo(map);
    } else {
      youRef.current.setLatLng([coords.lat, coords.lng]);
    }
    if (!nearFar) {
      const bounds = L.latLngBounds([[coords.lat, coords.lng], ...FOOD_COURTS.map((c) => [c.lat, c.lng] as [number, number])]);
      map.fitBounds(bounds, { padding: [48, 48], paddingBottomRight: [48, 220], maxZoom: 17 });
    }
  }, [coords, nearFar]);

  function focusCourt(c: FoodCourt) {
    setSelectedId(c.id);
    mapRef.current?.flyTo([c.lat, c.lng], Math.max(mapRef.current.getZoom(), 17), { duration: 0.6 });
  }

  function retryTiles() {
    setTiles("loading");
    tilesRef.current?.redraw();
  }

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div ref={containerRef} className="absolute inset-0 z-0" aria-label="Map of NTU food courts" role="region" />
      {tiles === "loading" && <MapSkeleton overlay />}

      {/* Top: location status, kept small and non-blocking. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex flex-col items-start gap-2 p-3 pr-16">
        {status === "ask" && (
          <div className="pointer-events-auto surface flex w-full max-w-sm flex-col gap-3 p-4 animate-in fade-in slide-in-from-top-2">
            <p className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                <MapPin className="size-5" />
              </span>
              <span>
                <span className="block text-subtitle">See the closest food court</span>
                <span className="block text-caption text-muted-foreground">
                  Your location is only used on this phone to sort food courts by distance.
                </span>
              </span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="ghost" size="lg" onClick={() => setStatus("dismissed")}>
                Not now
              </Button>
              <Button size="lg" onClick={locate}>
                <LocateFixed /> Use location
              </Button>
            </div>
          </div>
        )}
        {status === "locating" && (
          <StatusChip>
            <Loader2 className="size-4 animate-spin text-primary" /> Finding your location…
          </StatusChip>
        )}
        {(status === "dismissed" || status === "unavailable") && (
          <button onClick={locate} className="pointer-events-auto tap">
            <StatusChip>
              <MapPinOff className="size-4 text-muted-foreground" />
              {status === "unavailable" ? "Couldn't get your location — tap to retry" : "Enable location to see distances"}
            </StatusChip>
          </button>
        )}
        {status === "denied" && (
          <StatusChip>
            <MapPinOff className="size-4 text-muted-foreground" /> Location is blocked in your browser settings
          </StatusChip>
        )}
        {status === "on" && nearFar && (
          <StatusChip>
            <Navigation className="size-4 text-muted-foreground" /> You&apos;re away from NTU — showing campus
          </StatusChip>
        )}
        {tiles === "error" && (
          <button onClick={retryTiles} className="pointer-events-auto tap">
            <StatusChip>
              <RefreshCw className="size-4 text-muted-foreground" /> Map didn&apos;t load — tap to retry
            </StatusChip>
          </button>
        )}
      </div>

      {coords && !nearFar && (
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Centre on my location"
          className="absolute top-24 right-2.5 z-[1000] bg-card shadow-[var(--shadow-card)]"
          onClick={() => mapRef.current?.flyTo([coords.lat, coords.lng], 17, { duration: 0.6 })}
        >
          <LocateFixed className="size-5" />
        </Button>
      )}

      {/* Bottom sheet: list of food courts, or details of the selected one. Map stays visible above it. */}
      <section
        aria-live="polite"
        className="absolute inset-x-0 bottom-0 z-[1000] max-h-[55%] overflow-y-auto rounded-t-3xl bg-card px-4 pt-2 pb-4 shadow-[0_-8px_24px_-12px_oklch(0.2_0.02_160/0.3)]"
      >
        <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-muted" aria-hidden />
        {/* OSM attribution lives here: Leaflet's own control would sit under this sheet or the location card. */}
        <p className="absolute top-2 right-4 text-[10px] text-muted-foreground">
          ©{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
            OpenStreetMap
          </a>
        </p>
        {selected ? (
          <CourtDetail court={selected} nearest={selected.id === nearestId} onClose={() => setSelectedId(null)} />
        ) : (
          <>
            <h1 className="text-subtitle">{coords && !nearFar ? "Food courts near you" : "Food courts at NTU"}</h1>
            <ul className="mt-2 flex flex-col gap-2">
              {courts.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => focusCourt(c)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-muted active:scale-[0.99]"
                  >
                    <span
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-xl",
                        hasMenu(c) ? "bg-secondary text-primary" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <MapPin className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-body font-semibold">{c.name}</span>
                        {c.id === nearestId && <NearestBadge />}
                      </span>
                      <span className="block truncate text-caption text-muted-foreground">
                        {status === "locating" ? (
                          <span className="inline-block h-3 w-28 animate-pulse rounded bg-muted align-middle" />
                        ) : c.distance !== null && !nearFar ? (
                          formatDistance(c.distance)
                        ) : (
                          c.area
                        )}
                        {hasMenu(c) ? ` · ${stallsAt(c.id).length} stalls` : " · Coming soon"}
                      </span>
                    </span>
                    <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function CourtDetail({
  court,
  nearest,
  onClose,
}: {
  court: FoodCourt & { distance: number | null };
  nearest: boolean;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-title">{court.name}</h2>
            {nearest && <NearestBadge />}
          </div>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-caption text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden /> {court.area}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden /> {court.hours}
            </span>
          </p>
          {court.distance !== null && court.distance <= FAR_FROM_CAMPUS_M && (
            <p className="mt-1 text-body font-semibold">{formatDistance(court.distance)}</p>
          )}
        </div>
        <Button variant="ghost" size="icon-lg" aria-label="Close details" onClick={onClose}>
          <X className="size-5" />
        </Button>
      </div>
      {hasMenu(court) ? (
        <Link href={`/order/${court.id}`} className={cn(buttonVariants({ size: "xl" }), "w-full")}>
          View menu <ChevronRight />
        </Link>
      ) : (
        <div className="flex flex-col gap-1">
          <Button size="xl" className="w-full" disabled>
            Menu coming soon
          </Button>
          <p className="text-center text-caption text-muted-foreground">This food court isn&apos;t on PlateFit yet.</p>
        </div>
      )}
    </div>
  );
}

const hasMenu = (c: FoodCourt) => stallsAt(c.id).length > 0;

function NearestBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
      <Navigation className="size-3 fill-current" aria-hidden /> Nearest
    </span>
  );
}

function StatusChip({ children }: { children: React.ReactNode }) {
  return (
    <span className="surface inline-flex items-center gap-2 rounded-full px-3 py-2 text-caption font-semibold">{children}</span>
  );
}

/** 44px tappable marker; nearest gets a label, selected gets the brand fill. */
function markerIcon(c: FoodCourt, { selected, nearest }: { selected: boolean; nearest: boolean }) {
  const live = hasMenu(c);
  const bg = selected ? "var(--primary)" : live ? "var(--card)" : "var(--muted)";
  const fg = selected ? "var(--primary-foreground)" : live ? "var(--primary)" : "var(--muted-foreground)";
  const label = nearest
    ? `<span style="position:absolute;top:-22px;left:50%;transform:translateX(-50%);white-space:nowrap;background:var(--primary);color:var(--primary-foreground);font:700 11px/1 var(--font-sans);padding:4px 7px;border-radius:999px;box-shadow:var(--shadow-card)">Nearest</span>`
    : "";
  const html = `<span style="position:relative;display:grid;place-items:center;width:44px;height:44px;border-radius:999px;background:${bg};color:${fg};box-shadow:0 2px 8px rgb(0 0 0 / .25), 0 0 0 ${selected ? 4 : 2}px ${selected ? "color-mix(in oklch, var(--primary) 30%, transparent)" : "#fff"};transform:scale(${selected ? 1.12 : 1});transition:transform .15s">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8"/><path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7"/><path d="m2.1 21.8 6.4-6.3"/><path d="m19 5-7 7"/></svg>
    ${label}
  </span>`;
  return L.divIcon({ html, className: "pf-marker", iconSize: [44, 44], iconAnchor: [22, 22] });
}
