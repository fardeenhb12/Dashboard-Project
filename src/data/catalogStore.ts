// Persisted catalog. Seeded from the dashboard fixture so existing screens keep
// their data, then editable by the Admin Inventory Manager.

import type { CatalogError, CatalogInput, CatalogItem } from "../domain/catalog";
import { isItemCategory, type ItemCategory } from "../domain/item";
import { createDashboardFixture } from "./dashboardFixture";
import type { StorageLike } from "./requestStore";

export const DEFAULT_CATALOG_STORAGE_KEY = "stationery.catalog.v1";

interface Snapshot {
  items: CatalogItem[];
}

function defaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function newId(): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `item-${random}`;
}

export function createCatalogFixture(now = new Date()): CatalogItem[] {
  return createDashboardFixture(now).items.map((item) => ({
    id: item.id,
    sku: item.sku,
    name: item.name,
    category: (item.category ?? "Other") as ItemCategory,
    description: "",
    unit: item.unit,
    packSize: null,
    minLevel: Math.max(1, Math.floor(item.reorderLevel / 2)),
    reorderLevel: item.reorderLevel,
    maxLevel: item.reorderLevel * 4,
    active: true,
  }));
}

function isSnapshot(value: unknown): value is Snapshot {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray((value as Snapshot).items)
  );
}

function validate(
  input: CatalogInput,
  items: CatalogItem[],
  editingId: string | null,
): CatalogError | null {
  const sku = input.sku.trim();
  const name = input.name.trim();
  const unit = input.unit.trim();
  if (sku === "") return "sku_required";
  if (name === "") return "name_required";
  if (unit === "") return "unit_required";
  if (
    items.some(
      (item) =>
        item.id !== editingId && item.sku.toLowerCase() === sku.toLowerCase(),
    )
  ) {
    return "sku_taken";
  }
  const levels = [input.minLevel, input.reorderLevel, input.maxLevel];
  for (const level of levels) {
    if (level !== null && (!Number.isInteger(level) || level < 0)) {
      return "level_invalid";
    }
  }
  if (input.minLevel > input.reorderLevel) return "level_invalid";
  if (input.maxLevel !== null && input.maxLevel < input.reorderLevel) {
    return "level_invalid";
  }
  return null;
}

function normalise(input: CatalogInput): CatalogInput {
  return {
    ...input,
    sku: input.sku.trim().toUpperCase(),
    name: input.name.trim(),
    unit: input.unit.trim(),
    description: input.description.trim(),
    category: isItemCategory(input.category) ? input.category : "Other",
  };
}

export interface CatalogStore {
  list(): CatalogItem[];
  get(id: string): CatalogItem | null;
  create(input: CatalogInput): { ok: true; data: CatalogItem } | { ok: false; code: CatalogError };
  update(id: string, input: CatalogInput): { ok: true; data: CatalogItem } | { ok: false; code: CatalogError };
  setActive(id: string, active: boolean): CatalogItem | null;
  reset(): CatalogItem[];
}

export function createCatalogStore(
  options: { storage?: StorageLike | null; now?: () => Date } = {},
): CatalogStore {
  const storage = options.storage === undefined ? defaultStorage() : options.storage;
  const now = options.now ?? (() => new Date());

  function load(): CatalogItem[] {
    const raw = storage?.getItem(DEFAULT_CATALOG_STORAGE_KEY) ?? null;
    if (raw !== null) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (isSnapshot(parsed) && parsed.items.length > 0) return parsed.items;
      } catch {
        // fall through to a clean fixture
      }
    }
    const seeded = createCatalogFixture(now());
    storage?.setItem(DEFAULT_CATALOG_STORAGE_KEY, JSON.stringify({ items: seeded }));
    return seeded;
  }

  let items = load();

  function commit(next: CatalogItem[]): void {
    items = next;
    storage?.setItem(DEFAULT_CATALOG_STORAGE_KEY, JSON.stringify({ items: next }));
  }

  return {
    list: () => structuredClone(items),
    get(id) {
      const match = items.find((item) => item.id === id);
      return match ? structuredClone(match) : null;
    },
    create(input) {
      const error = validate(input, items, null);
      if (error !== null) return { ok: false, code: error };
      const item: CatalogItem = { id: newId(), active: true, ...normalise(input) };
      commit([...items, item]);
      return { ok: true, data: structuredClone(item) };
    },
    update(id, input) {
      if (!items.some((item) => item.id === id)) {
        return { ok: false, code: "sku_required" };
      }
      const error = validate(input, items, id);
      if (error !== null) return { ok: false, code: error };
      const updated = items.map((item) =>
        item.id === id ? { ...item, ...normalise(input) } : item,
      );
      commit(updated);
      const match = updated.find((item) => item.id === id)!;
      return { ok: true, data: structuredClone(match) };
    },
    setActive(id, active) {
      const match = items.find((item) => item.id === id);
      if (!match) return null;
      const updated = items.map((item) => (item.id === id ? { ...item, active } : item));
      commit(updated);
      return structuredClone(updated.find((item) => item.id === id)!);
    },
    reset() {
      const seeded = createCatalogFixture(now());
      commit(seeded);
      return structuredClone(seeded);
    },
  };
}
