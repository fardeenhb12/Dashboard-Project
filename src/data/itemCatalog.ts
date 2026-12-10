// Synchronous item labels for request screens. The catalog is synthetic and
// seeded from the dashboard fixture, so this is a lookup, not a second source.

import { createDashboardFixture } from "./dashboardFixture";

const SEED = new Date("2026-01-01T00:00:00.000Z");
let labels: Map<string, { name: string; unit: string; category: string }> | null = null;

function catalog(): Map<string, { name: string; unit: string; category: string }> {
  if (labels === null) {
    labels = new Map(
      createDashboardFixture(SEED).items.map((item) => [
        item.id,
        { name: item.name, unit: item.unit, category: item.category ?? "Other" },
      ]),
    );
  }
  return labels;
}

export function itemLabel(itemId: string): string {
  return catalog().get(itemId)?.name ?? itemId;
}

export function itemUnit(itemId: string): string {
  return catalog().get(itemId)?.unit ?? "";
}

export function itemCategory(itemId: string): string {
  return catalog().get(itemId)?.category ?? "Other";
}
