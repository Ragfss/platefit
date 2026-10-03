import { COMPONENTS, POINTS_RULES, type Component } from "../config/koufu";

export type PlateItem = { component: Component; percentRemaining: number; note?: string };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Box–Muller standard normal from a uniform RNG. */
export function gaussian(rng: () => number = Math.random) {
  const u = 1 - rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Grams left per component, using per-component AI estimates where available. */
export function wasteByComponent(
  served: Partial<Record<Component, number>>,
  items: PlateItem[],
  overallPercent: number,
) {
  const out: Partial<Record<Component, number>> = {};
  for (const comp of COMPONENTS) {
    const grams = served[comp];
    if (!grams) continue;
    const pct = items.find((i) => i.component === comp)?.percentRemaining ?? overallPercent;
    out[comp] = (grams * clamp(pct, 0, 100)) / 100;
  }
  return out;
}

/**
 * Simulated smart-bin load-cell reading. Real bins would weigh what the student scrapes in;
 * here we take the expected waste and add scale noise. `forceMismatch` simulates someone
 * scanning a clean-looking plate but dumping a lot of food (or vice versa).
 */
export function simulateBinWeight(
  expectedWasteGrams: number,
  servedGrams: number,
  { forceMismatch = false, rng = Math.random }: { forceMismatch?: boolean; rng?: () => number } = {},
) {
  if (forceMismatch) {
    const offset = servedGrams * (0.3 + rng() * 0.2);
    const flipped = expectedWasteGrams > servedGrams * 0.45 ? -offset : offset;
    return round1(clamp(expectedWasteGrams + flipped, 2, servedGrams));
  }
  const noisy = expectedWasteGrams * (1 + gaussian(rng) * 0.07) + gaussian(rng) * 6;
  return round1(clamp(noisy, 0, servedGrams * 1.05));
}

export function evaluateMatch(servedGrams: number, photoPercent: number, binWeightGrams: number) {
  const binPercent = round1(clamp((binWeightGrams / servedGrams) * 100, 0, 100));
  const discrepancy = round1(Math.abs(binPercent - photoPercent));
  const verified = discrepancy <= POINTS_RULES.verifyTolerancePercent;
  return { binPercent, discrepancy, verified };
}

/** Scan points for every verified match; fit bonus when the bin says < threshold % was left. */
export function pointsFor(verified: boolean, binPercent: number) {
  if (!verified) return [];
  const entries: { type: "SCAN" | "FIT_BONUS"; points: number }[] = [
    { type: "SCAN", points: POINTS_RULES.scanPoints },
  ];
  if (binPercent < POINTS_RULES.fitThresholdPercent) {
    entries.push({ type: "FIT_BONUS", points: POINTS_RULES.fitBonusPoints });
  }
  return entries;
}
