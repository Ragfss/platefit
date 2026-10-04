/**
 * Generates ~6 weeks of realistic order + waste history for every stall in src/config/koufu.ts.
 * Deterministic (seeded RNG) so the dashboard looks the same every time you reset.
 *
 *   npm run db:reset   → wipe + reseed
 *
 * Tweak the knobs in SEED_CONFIG to change the story.
 */
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/db";
import {
  BINS,
  COMPONENTS,
  DEMO_STUDENT,
  VENDOR_STALLS,
  dishPrice,
  servedComponents,
  type Component,
  type Dish,
  type Portion,
} from "../src/config/koufu";
import { gaussian, pointsFor } from "../src/lib/waste";

const SEED_CONFIG = {
  days: 42,
  rngSeed: 20260904,
  /** Share of orders where the student completes photo + bin scan. */
  participation: 0.88,
  /** Share of seeded matches that fail verification (photo vs bin disagree). */
  unverifiedRate: 0.05,
  cleanPlateRate: 0.22,
  /** Base orders per weekday; weekends are ~40% of this (campus is quieter). */
  ordersPerWeekday: {
    "chinese-economy-rice": 72,
    "chicken-rice": 62,
    "noodle-bar": 55,
    "western-grill": 45,
    "drinks-desserts": 80,
  } as Record<string, number>,
  /** Mean fraction of each component left on the plate. */
  baseWaste: { rice: 0.24, protein: 0.08, vegetables: 0.22, noodles: 0.17, soup: 0.38, other: 0.1 } as Record<
    Component,
    number
  >,
  /** Per-stall overrides of baseWaste. */
  stallWaste: {
    "chicken-rice": { rice: 0.33 },
    "noodle-bar": { soup: 0.48, noodles: 0.24 },
    "western-grill": { vegetables: 0.36, other: 0.18 },
  } as Record<string, Partial<Record<Component, number>>>,
  /** The before/after story: this stall cut its default rice portion partway through. */
  portionChange: {
    stallSlug: "chinese-economy-rice",
    component: "rice" as Component,
    day: 21,
    factor: 0.8,
    wasteBefore: 0.36,
    wasteAfter: 0.11,
  },
  /** Daily kitchen leftovers (grams) per stall, by component. */
  unsoldPerDay: {
    "chinese-economy-rice": { rice: 2600, vegetables: 1800, protein: 900 },
    "chicken-rice": { rice: 3200, protein: 1100 },
    "noodle-bar": { noodles: 1500, soup: 2400, protein: 500 },
    "western-grill": { other: 1400, protein: 700, vegetables: 600 },
    "drinks-desserts": { other: 900 },
  } as Record<string, Partial<Record<Component, number>>>,
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(SEED_CONFIG.rngSeed);
const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

function weightedPick<T>(items: [T, number][]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [item, w] of items) {
    if ((r -= w) <= 0) return item;
  }
  return items[items.length - 1][0];
}

/** Minutes after midnight, shaped around lunch and dinner peaks. */
function orderMinute(isDrinks: boolean) {
  const slot = weightedPick<"breakfast" | "lunch" | "afternoon" | "dinner">([
    ["breakfast", isDrinks ? 0.2 : 0.07],
    ["lunch", 0.48],
    ["afternoon", isDrinks ? 0.2 : 0.12],
    ["dinner", 0.3],
  ]);
  const m =
    slot === "breakfast"
      ? 8 * 60 + rng() * 150
      : slot === "lunch"
        ? 12 * 60 + 20 + gaussian(rng) * 38
        : slot === "afternoon"
          ? 14 * 60 + rng() * 180
          : 18 * 60 + 30 + gaussian(rng) * 42;
  return Math.round(clamp(m, 7 * 60 + 30, 21 * 60));
}

function dishWeights(dishes: Dish[]): [Dish, number][] {
  return dishes.map((d) => [d, d.popular ? 2.2 : 1]);
}

async function main() {
  console.log("Seeding PlateFit demo data…");
  await prisma.pointsEntry.deleteMany();
  await prisma.wasteItem.deleteMany();
  await prisma.match.deleteMany();
  await prisma.binEvent.deleteMany();
  await prisma.plateScan.deleteMany();
  await prisma.order.deleteMany();
  await prisma.unsoldLog.deleteMany();
  await prisma.portionChange.deleteMany();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startDay = new Date(today);
  startDay.setDate(startDay.getDate() - SEED_CONFIG.days);

  const orders: Record<string, unknown>[] = [];
  const scans: object[] = [];
  const bins: object[] = [];
  const matches: object[] = [];
  const wasteItems: object[] = [];
  const unsold: object[] = [];
  const points: object[] = [];

  const pc = SEED_CONFIG.portionChange;
  const changeDate = new Date(startDay);
  changeDate.setDate(changeDate.getDate() + pc.day);
  changeDate.setHours(7, 0, 0, 0);

  let codeCounter = 0;
  const demoCandidates: number[] = [];

  for (let day = 0; day < SEED_CONFIG.days; day++) {
    const date = new Date(startDay);
    date.setDate(date.getDate() + day);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    // Gentle campus-wide improvement as PlateFit adoption grows.
    const adoption = 1 - 0.12 * (day / SEED_CONFIG.days);

    for (const stall of VENDOR_STALLS) {
      const base = SEED_CONFIG.ordersPerWeekday[stall.slug] ?? 50;
      const count = Math.round(base * (weekend ? 0.4 : 1) * (0.85 + rng() * 0.3));
      const afterChange = stall.slug === pc.stallSlug && day >= pc.day;

      for (let i = 0; i < count; i++) {
        const dish = weightedPick(dishWeights(stall.dishes));
        const portion = weightedPick<Portion>([
          ["SMALL", 0.18],
          ["REGULAR", 0.67],
          ["LARGE", 0.15],
        ]);
        const options = (dish.options ?? []).filter((o) => rng() < (o.component ? 0.12 : 0.3)).map((o) => o.id);

        const served = servedComponents(dish, portion, options);
        if (afterChange && served[pc.component]) served[pc.component]! *= pc.factor;
        const servedGrams = Math.round(Object.values(served).reduce((s, g) => s + (g ?? 0), 0));

        const minute = orderMinute(stall.slug === "drinks-desserts");
        const createdAt = new Date(date);
        createdAt.setMinutes(minute, Math.floor(rng() * 60));

        const orderId = randomUUID();
        codeCounter++;
        const scanned = rng() < SEED_CONFIG.participation;
        orders.push({
          id: orderId,
          code: `${String.fromCharCode(65 + (codeCounter % 26))}${(codeCounter % 90) + 10}`,
          studentId: `stu-${Math.floor(rng() * 900)}`,
          stallSlug: stall.slug,
          dishSlug: dish.slug,
          portion,
          options: JSON.stringify(options),
          priceCents: dishPrice(dish, portion),
          servedGrams,
          status: scanned ? "MATCHED" : "PLACED",
          source: "SEED",
          createdAt,
        });
        if (!scanned) continue;

        // How much of each component is left on the plate.
        const clean = rng() < SEED_CONFIG.cleanPlateRate;
        const portionFactor = portion === "LARGE" ? 1.45 : portion === "SMALL" ? 0.7 : 1;
        const waste: Partial<Record<Component, number>> = {};
        for (const comp of COMPONENTS) {
          const g = served[comp];
          if (!g) continue;
          let mean = SEED_CONFIG.stallWaste[stall.slug]?.[comp] ?? SEED_CONFIG.baseWaste[comp];
          if (stall.slug === pc.stallSlug && comp === pc.component) {
            mean = afterChange ? pc.wasteAfter : pc.wasteBefore;
          }
          if (comp === "rice" && options.includes("less-rice")) mean *= 0.45;
          const frac = clean
            ? rng() * 0.03
            : clamp(-Math.log(1 - rng()) * mean * portionFactor * adoption, 0, 1);
          waste[comp] = g * frac;
        }
        const wasteGrams = Object.values(waste).reduce((s, g) => s + (g ?? 0), 0);
        const binWeight = round1(Math.max(0, wasteGrams * (1 + gaussian(rng) * 0.05) + gaussian(rng) * 4));
        const binPercent = round1(clamp((binWeight / servedGrams) * 100, 0, 100));
        const unverified = rng() < SEED_CONFIG.unverifiedRate;
        const photoPercent = round1(
          clamp(unverified ? binPercent + (rng() < 0.5 ? -1 : 1) * (20 + rng() * 25) : binPercent + gaussian(rng) * 4, 0, 100),
        );
        const discrepancy = round1(Math.abs(photoPercent - binPercent));
        const verified = !unverified;

        const scanAt = new Date(createdAt.getTime() + (20 + rng() * 25) * 60_000);
        scans.push({
          id: randomUUID(),
          orderId,
          percentRemaining: photoPercent,
          summary: "Seeded historical scan",
          items: "[]",
          confidence: "medium",
          method: "AI",
          createdAt: scanAt,
        });
        const binEventId = randomUUID();
        bins.push({ id: binEventId, binId: pick(BINS).id, weightGrams: binWeight, detectedAt: scanAt });
        const matchId = randomUUID();
        matches.push({
          id: matchId,
          orderId,
          binEventId,
          photoPercent,
          binPercent,
          wasteGrams: binWeight,
          verified,
          discrepancy,
          createdAt: scanAt,
        });
        const scale = wasteGrams > 0 ? binWeight / wasteGrams : 0;
        for (const [comp, g] of Object.entries(waste) as [Component, number][]) {
          if (g * scale < 0.5) continue;
          wasteItems.push({
            id: randomUUID(),
            matchId,
            stallSlug: stall.slug,
            dishSlug: dish.slug,
            component: comp,
            grams: round1(g * scale),
            createdAt: scanAt,
          });
        }
        if (verified && day >= SEED_CONFIG.days - 21 && !weekend) demoCandidates.push(orders.length - 1);
      }

      for (const [comp, grams] of Object.entries(SEED_CONFIG.unsoldPerDay[stall.slug] ?? {}) as [Component, number][]) {
        unsold.push({
          id: randomUUID(),
          stallSlug: stall.slug,
          component: comp,
          grams: Math.round(grams * (weekend ? 0.5 : 1) * (0.7 + rng() * 0.6)),
          date,
        });
      }
    }
  }

  // Give the demo student a believable recent history (roughly one meal every other weekday).
  const demoPicks = new Set<number>();
  while (demoPicks.size < 11 && demoCandidates.length) {
    demoPicks.add(demoCandidates[Math.floor(rng() * demoCandidates.length)]);
  }
  const matchByOrder = new Map(matches.map((m) => [(m as { orderId: string }).orderId, m as Record<string, unknown>]));
  for (const idx of demoPicks) {
    const order = orders[idx];
    order.studentId = DEMO_STUDENT.id;
    const m = matchByOrder.get(order.id as string)!;
    for (const p of pointsFor(m.verified as boolean, m.binPercent as number)) {
      points.push({
        id: randomUUID(),
        studentId: DEMO_STUDENT.id,
        orderId: order.id,
        type: p.type,
        points: p.points,
        createdAt: m.createdAt,
      });
    }
  }

  const chunk = async (rows: object[], fn: (data: object[]) => Promise<unknown>) => {
    for (let i = 0; i < rows.length; i += 2000) await fn(rows.slice(i, i + 2000));
  };
  /* eslint-disable @typescript-eslint/no-explicit-any */
  await chunk(orders, (d) => prisma.order.createMany({ data: d as any }));
  await chunk(scans, (d) => prisma.plateScan.createMany({ data: d as any }));
  await chunk(bins, (d) => prisma.binEvent.createMany({ data: d as any }));
  await chunk(matches, (d) => prisma.match.createMany({ data: d as any }));
  await chunk(wasteItems, (d) => prisma.wasteItem.createMany({ data: d as any }));
  await chunk(unsold, (d) => prisma.unsoldLog.createMany({ data: d as any }));
  await chunk(points, (d) => prisma.pointsEntry.createMany({ data: d as any }));
  /* eslint-enable @typescript-eslint/no-explicit-any */

  const changedStall = VENDOR_STALLS.find((s) => s.slug === pc.stallSlug);
  const refDish = changedStall?.dishes[0];
  if (changedStall && refDish) {
    const before = Math.round(servedComponents(refDish, "REGULAR", [])[pc.component] ?? 0);
    await prisma.portionChange.create({
      data: {
        stallSlug: pc.stallSlug,
        dishSlug: "all",
        component: pc.component,
        beforeGrams: before,
        afterGrams: Math.round(before * pc.factor),
        changedAt: changeDate,
        note: `Default ${pc.component} portion reduced ${Math.round((1 - pc.factor) * 100)}% across all dishes`,
      },
    });
  }

  console.log(
    `Done: ${orders.length} orders, ${matches.length} matched scans, ${wasteItems.length} waste items, ` +
      `${unsold.length} unsold logs, ${demoPicks.size} demo-student meals.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
