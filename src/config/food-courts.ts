/**
 * Food courts (canteens) shown on the map and the Order tab. A canteen's stalls are the STALLS in
 * koufu.ts with its `foodCourtId`; a canteen with no stalls shows as "coming soon".
 *
 * Coordinates are approximate (placed by hand on OpenStreetMap) — check them on
 * openstreetmap.org before a public demo.
 */

export type FoodCourt = {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  hours: string;
  emoji: string;
  /** Tailwind gradient classes for the canteen's tile. */
  gradient: string;
};

/** Map starts here when location is unknown. */
export const NTU_CENTER = { lat: 1.3456, lng: 103.6818, zoom: 16 } as const;

export const FOOD_COURTS: FoodCourt[] = [
  {
    id: "koufu-ntu",
    name: "Koufu @ NTU",
    area: "South Spine",
    lat: 1.3427,
    lng: 103.6822,
    hours: "7am – 9pm",
    emoji: "🏬",
    gradient: "from-emerald-500 to-green-700",
  },
  {
    id: "north-spine",
    name: "North Spine Food Court",
    area: "North Spine",
    lat: 1.3474,
    lng: 103.6803,
    hours: "7am – 9pm",
    emoji: "🍱",
    gradient: "from-sky-500 to-indigo-600",
  },
  {
    id: "pioneer",
    name: "Pioneer Food Court",
    area: "Pioneer Hall",
    lat: 1.3437,
    lng: 103.6876,
    hours: "7am – 9pm",
    emoji: "🍲",
    gradient: "from-rose-500 to-orange-500",
  },
];

/** Great-circle distance in metres. */
export function distanceMetres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(m: number) {
  const walkMin = Math.max(1, Math.round(m / 80)); // ~80 m per minute walking
  const dist = m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
  return `${dist} · ${walkMin} min walk`;
}

export function getFoodCourt(id: string) {
  return FOOD_COURTS.find((c) => c.id === id);
}
