"use client";

import dynamic from "next/dynamic";
import { MapSkeleton } from "./map-skeleton";

// Leaflet touches `window` at import time, so the map only renders in the browser.
export const MapLoader = dynamic(() => import("./food-court-map").then((m) => m.FoodCourtMap), {
  ssr: false,
  loading: () => <MapSkeleton />,
});
