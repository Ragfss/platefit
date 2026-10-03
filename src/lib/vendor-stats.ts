import "server-only";
import {
  COMPONENTS,
  COMPONENT_LABELS,
  COST_PER_KG,
  POINTS_RULES,
  getStall,
  servedComponents,
  type Component,
  type Portion,
} from "@/config/koufu";
import { prisma } from "./db";
import { parseOptions } from "./orders";

const DAY = 86_400_000;
const RANGE_DAYS = 42;

const dayKey = (d: Date) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
};
const fmtDay = (t: number) => new Date(t).toLocaleDateString("en-SG", { day: "numeric", month: "short" });

export type Recommendation = {
  kind: "reduce" | "unsold" | "success";
  title: string;
  body: string;
  savingsPerWeek?: number;
  stat?: string;
};

export async function getStallOverview() {
  const now = Date.now();
  const since = new Date(now - 14 * DAY);
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: since }, match: { isNot: null } },
    select: { stallSlug: true, createdAt: true, servedGrams: true, match: { select: { wasteGrams: true } } },
  });
  const out: Record<string, { thisWeek: { w: number; s: number; n: number }; lastWeek: { w: number; s: number; n: number } }> = {};
  for (const o of orders) {
    out[o.stallSlug] ??= { thisWeek: { w: 0, s: 0, n: 0 }, lastWeek: { w: 0, s: 0, n: 0 } };
    const bucket = o.createdAt.getTime() >= now - 7 * DAY ? out[o.stallSlug].thisWeek : out[o.stallSlug].lastWeek;
    bucket.w += o.match!.wasteGrams;
    bucket.s += o.servedGrams;
    bucket.n++;
  }
  return Object.fromEntries(
    Object.entries(out).map(([slug, v]) => {
      const pct = v.thisWeek.s ? (v.thisWeek.w / v.thisWeek.s) * 100 : 0;
      const prev = v.lastWeek.s ? (v.lastWeek.w / v.lastWeek.s) * 100 : 0;
      return [slug, { plates: v.thisWeek.n, wasteKg: v.thisWeek.w / 1000, wastePct: pct, deltaPct: pct - prev }];
    }),
  );
}

export async function getVendorStats(stallSlug: string) {
  const stall = getStall(stallSlug)!;
  const now = Date.now();
  const today = dayKey(new Date());
  const start = new Date(today - RANGE_DAYS * DAY);

  const [orders, wasteItems, unsold, changes] = await Promise.all([
    prisma.order.findMany({
      where: { stallSlug, createdAt: { gte: start }, match: { isNot: null } },
      select: {
        id: true,
        createdAt: true,
        dishSlug: true,
        portion: true,
        options: true,
        servedGrams: true,
        source: true,
        match: { select: { wasteGrams: true, binPercent: true, verified: true, binEvent: { select: { binId: true } } } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.wasteItem.findMany({
      where: { stallSlug, createdAt: { gte: start } },
      select: { createdAt: true, component: true, dishSlug: true, grams: true },
    }),
    prisma.unsoldLog.findMany({ where: { stallSlug, date: { gte: start } } }),
    prisma.portionChange.findMany({ where: { stallSlug }, orderBy: { changedAt: "asc" } }),
  ]);

  // --- Daily waste % with 7-day rolling average ---
  const daily = new Map<number, { w: number; s: number }>();
  for (let t = start.getTime(); t < today + DAY; t += DAY) daily.set(dayKey(new Date(t)), { w: 0, s: 0 });
  for (const o of orders) {
    const d = daily.get(dayKey(o.createdAt));
    if (d) {
      d.w += o.match!.wasteGrams;
      d.s += o.servedGrams;
    }
  }
  const dayList = [...daily.entries()].filter(([, v]) => v.s > 0);
  const trend = dayList.map(([t, v], i) => {
    const window = dayList.slice(Math.max(0, i - 6), i + 1);
    const ws = window.reduce((a, [, x]) => a + x.w, 0);
    const ss = window.reduce((a, [, x]) => a + x.s, 0);
    return { t, label: fmtDay(t), daily: round1((v.w / v.s) * 100), rolling: round1((ws / ss) * 100) };
  });

  // --- Weekly waste by component (kg) + plate vs unsold ---
  const weekStart = (t: number) => today - Math.ceil((today - dayKey(new Date(t)) + 1) / (7 * DAY)) * 7 * DAY + DAY;
  const weeks = new Map<number, Record<string, number>>();
  for (let i = RANGE_DAYS / 7 - 1; i >= 0; i--) {
    const ws = today - (i + 1) * 7 * DAY + DAY;
    weeks.set(ws, { plate: 0, unsold: 0, ...Object.fromEntries(COMPONENTS.map((c) => [c, 0])) });
  }
  for (const w of wasteItems) {
    const row = weeks.get(weekStart(w.createdAt.getTime()));
    if (row) {
      row[w.component] += w.grams / 1000;
      row.plate += w.grams / 1000;
    }
  }
  for (const u of unsold) {
    const row = weeks.get(weekStart(u.date.getTime()));
    if (row) row.unsold += u.grams / 1000;
  }
  const usedComponents = COMPONENTS.filter((c) => wasteItems.some((w) => w.component === c));
  const weekly = [...weeks.entries()].map(([t, v]) => ({
    label: `Wk of ${fmtDay(t)}`,
    short: fmtDay(t),
    ...Object.fromEntries(Object.entries(v).map(([k, n]) => [k, round1(n)])),
  }));

  // --- Last 7 days vs previous 7 KPIs ---
  const inRange = (t: Date, from: number, to: number) => t.getTime() >= from && t.getTime() < to;
  const kpiFor = (from: number, to: number) => {
    const os = orders.filter((o) => inRange(o.createdAt, from, to));
    const w = os.reduce((a, o) => a + o.match!.wasteGrams, 0);
    const s = os.reduce((a, o) => a + o.servedGrams, 0);
    const fit = os.filter((o) => o.match!.binPercent < POINTS_RULES.fitThresholdPercent).length;
    const cost = wasteItems
      .filter((x) => inRange(x.createdAt, from, to))
      .reduce((a, x) => a + (x.grams / 1000) * COST_PER_KG[x.component as Component], 0);
    return {
      plates: os.length,
      wasteKg: w / 1000,
      perPlate: os.length ? w / os.length : 0,
      wastePct: s ? (w / s) * 100 : 0,
      fitRate: os.length ? (fit / os.length) * 100 : 0,
      cost,
    };
  };
  const kpis = { current: kpiFor(now - 7 * DAY, now + DAY), previous: kpiFor(now - 14 * DAY, now - 7 * DAY) };

  // --- Waste by dish (last 14 days) ---
  const recentFrom = now - 14 * DAY;
  const byDish = stall.dishes
    .map((d) => {
      const os = orders.filter((o) => o.dishSlug === d.slug && o.createdAt.getTime() >= recentFrom);
      const w = os.reduce((a, o) => a + o.match!.wasteGrams, 0);
      const s = os.reduce((a, o) => a + o.servedGrams, 0);
      return { dish: d.name, perPlate: os.length ? Math.round(w / os.length) : 0, pct: s ? round1((w / s) * 100) : 0, plates: os.length };
    })
    .sort((a, b) => b.perPlate - a.perPlate);

  // --- Per dish × component leftover rate (last 14 days) → recommendations ---
  const changeFactor = (comp: Component, dishSlug: string, at: Date) =>
    changes
      .filter((c) => c.component === comp && (c.dishSlug === "all" || c.dishSlug === dishSlug) && c.changedAt <= at)
      .reduce((f, c) => f * (c.afterGrams / Math.max(1, c.beforeGrams)), 1);

  const servedAgg: Record<string, number> = {};
  const wasteAgg: Record<string, number> = {};
  const countAgg: Record<string, number> = {};
  for (const o of orders) {
    if (o.createdAt.getTime() < recentFrom) continue;
    const dish = stall.dishes.find((d) => d.slug === o.dishSlug);
    if (!dish) continue;
    const served = servedComponents(dish, o.portion as Portion, parseOptions(o.options));
    for (const [c, g] of Object.entries(served) as [Component, number][]) {
      const key = `${o.dishSlug}|${c}`;
      servedAgg[key] = (servedAgg[key] ?? 0) + g * changeFactor(c, o.dishSlug, o.createdAt);
      countAgg[key] = (countAgg[key] ?? 0) + 1;
    }
  }
  for (const w of wasteItems) {
    if (w.createdAt.getTime() < recentFrom) continue;
    const key = `${w.dishSlug}|${w.component}`;
    wasteAgg[key] = (wasteAgg[key] ?? 0) + w.grams;
  }

  const recommendations: Recommendation[] = [];
  const reduce: Recommendation[] = [];
  for (const [key, served] of Object.entries(servedAgg)) {
    const [dishSlug, comp] = key.split("|") as [string, Component];
    const rate = (wasteAgg[key] ?? 0) / served;
    if (rate < 0.2 || (countAgg[key] ?? 0) < 20 || served / 2 < 2000) continue;
    const cut = Math.min(30, Math.max(10, Math.round((rate * 70) / 5) * 5));
    const servedKgPerWeek = served / 2 / 1000;
    const savings = servedKgPerWeek * (cut / 100) * COST_PER_KG[comp] * 1.15; // + ~15% for prep/energy
    if (savings < 3) continue;
    const dishName = stall.dishes.find((d) => d.slug === dishSlug)?.name ?? dishSlug;
    const label = COMPONENT_LABELS[comp].toLowerCase();
    const action =
      comp === "soup"
        ? `using a smaller ladle for soup/sauce (~${cut}% less) or making it opt-in`
        : comp === "vegetables"
          ? `cutting the vegetable side by ~${cut}% or making it opt-in`
          : comp === "other"
            ? `reducing the sides (e.g. fries) by ~${cut}%`
            : `reducing the default ${label === "meat & protein" ? "protein" : label} portion by ~${cut}%`;
    reduce.push({
      kind: "reduce",
      title: `${COMPONENT_LABELS[comp]} waste is consistently high for ${dishName}`,
      body: `Students leave about ${Math.round(rate * 100)}% of the ${label} on average. Consider ${action}, about ${(servedKgPerWeek * (cut / 100)).toFixed(1)} kg less food wasted per week.`,
      savingsPerWeek: savings,
      stat: `${Math.round(rate * 100)}% left`,
    });
  }
  reduce.sort((a, b) => (b.savingsPerWeek ?? 0) - (a.savingsPerWeek ?? 0));
  recommendations.push(...reduce.slice(0, 3));

  // Kitchen leftovers
  const unsoldByComp: Record<string, number> = {};
  const unsoldDays = new Set(unsold.map((u) => dayKey(u.date))).size || 1;
  for (const u of unsold) unsoldByComp[u.component] = (unsoldByComp[u.component] ?? 0) + u.grams;
  const [topUnsold] = Object.entries(unsoldByComp).sort((a, b) => b[1] - a[1]);
  if (topUnsold && topUnsold[1] / unsoldDays > 1500) {
    const comp = topUnsold[0] as Component;
    const perDay = topUnsold[1] / unsoldDays / 1000;
    recommendations.push({
      kind: "unsold",
      title: `Unsold ${COMPONENT_LABELS[comp].toLowerCase()} at closing`,
      body: `About ${perDay.toFixed(1)} kg of ${COMPONENT_LABELS[comp].toLowerCase()} is left unsold each day. Cooking a smaller final batch after the dinner peak could cut this.`,
      savingsPerWeek: perDay * 7 * 0.5 * COST_PER_KG[comp],
      stat: `${perDay.toFixed(1)} kg/day`,
    });
  }

  // Before/after for any portion change
  const change = changes[0] ?? null;
  let changeImpact: { before: number; after: number; reduction: number; date: string; dateT: number; note: string } | null = null;
  if (change) {
    const ct = dayKey(change.changedAt);
    const agg = (os: typeof orders) => {
      const w = os.reduce((a, o) => a + o.match!.wasteGrams, 0);
      const s = os.reduce((a, o) => a + o.servedGrams, 0);
      return s ? (w / s) * 100 : 0;
    };
    const before = agg(orders.filter((o) => o.createdAt.getTime() < ct));
    const after = agg(orders.filter((o) => o.createdAt.getTime() >= ct));
    changeImpact = {
      before: round1(before),
      after: round1(after),
      reduction: Math.round(((before - after) / before) * 100),
      date: fmtDay(ct),
      dateT: ct,
      note: change.note,
    };
    recommendations.unshift({
      kind: "success",
      title: `Portion change is working`,
      body: `Since ${fmtDay(ct)} (${change.note.toLowerCase()}), plate waste fell from ${before.toFixed(0)}% to ${after.toFixed(0)}% of food served.`,
      stat: `−${changeImpact.reduction}%`,
    });
  }

  const recent = orders
    .slice(-8)
    .reverse()
    .map((o) => ({
      id: o.id,
      time: o.createdAt.toLocaleString("en-SG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }),
      dish: stall.dishes.find((d) => d.slug === o.dishSlug)?.name ?? o.dishSlug,
      portion: o.portion,
      wasteGrams: Math.round(o.match!.wasteGrams),
      pct: Math.round(o.match!.binPercent),
      verified: o.match!.verified,
      bin: o.match!.binEvent.binId,
      live: o.source === "LIVE",
    }));

  const verifiedRate = orders.length ? (orders.filter((o) => o.match!.verified).length / orders.length) * 100 : 0;

  return {
    stall: { slug: stall.slug, name: stall.name, unit: stall.unit, emoji: stall.emoji },
    kpis,
    trend,
    weekly,
    usedComponents,
    byDish,
    recommendations,
    changeImpact,
    recent,
    totals: { plates: orders.length, verifiedRate },
  };
}

export type VendorStats = Awaited<ReturnType<typeof getVendorStats>>;

function round1(n: number) {
  return Math.round(n * 10) / 10;
}
