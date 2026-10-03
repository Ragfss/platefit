import { getDish, servedComponents, type Component, type Portion } from "../config/koufu";
import { prisma } from "./db";

/** Served grams per component, including any portion change the stall has already made. */
export async function servedForOrder(stallSlug: string, dishSlug: string, portion: Portion, options: string[], at = new Date()) {
  const dish = getDish(stallSlug, dishSlug);
  if (!dish) return null;
  const served = servedComponents(dish, portion, options);
  const changes = await prisma.portionChange.findMany({
    where: { stallSlug, changedAt: { lte: at }, dishSlug: { in: ["all", dishSlug] } },
  });
  for (const c of changes) {
    const comp = c.component as Component;
    if (served[comp] && c.beforeGrams > 0) served[comp]! *= c.afterGrams / c.beforeGrams;
  }
  return served;
}

export function totalGrams(served: Partial<Record<Component, number>>) {
  return Math.round(Object.values(served).reduce((s, g) => s + (g ?? 0), 0));
}

export function parseOptions(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
