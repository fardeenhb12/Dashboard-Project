// Synchronous item labels for request and report screens. Reads the persisted
// catalog, seeding the fixture when nothing is stored yet.

import { DEFAULT_CATALOG_STORAGE_KEY, createCatalogFixture } from "./catalogStore";
import type { CatalogItem } from "../domain/catalog";

let cachedRaw: string | null | undefined;
let cachedItems: CatalogItem[] = [];

function readItems(): CatalogItem[] {
  let raw: string | null;
  try {
    raw = typeof window === "undefined" ? null : window.localStorage.getItem(DEFAULT_CATALOG_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cachedItems;
  cachedRaw = raw;
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw) as { items?: CatalogItem[] };
      if (Array.isArray(parsed.items) && parsed.items.length > 0) {
        cachedItems = parsed.items;
        return cachedItems;
      }
    } catch {
      // fall through to the fixture
    }
  }
  cachedItems = createCatalogFixture();
  return cachedItems;
}

function item(itemId: string): CatalogItem | undefined {
  return readItems().find((candidate) => candidate.id === itemId);
}

export function itemLabel(itemId: string): string {
  return item(itemId)?.name ?? itemId;
}

export function itemUnit(itemId: string): string {
  return item(itemId)?.unit ?? "";
}

export function itemCategory(itemId: string): string {
  return item(itemId)?.category ?? "Other";
}

export function inactiveItemIds(): Set<string> {
  return new Set(
    readItems()
      .filter((candidate) => !candidate.active)
      .map((candidate) => candidate.id),
  );
}
