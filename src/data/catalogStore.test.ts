import { describe, expect, test } from "vitest";
import { createCatalogStore } from "./catalogStore";
import { inactiveItemIds } from "./itemCatalog";
import type { StorageLike } from "./requestStore";

const NOW = new Date("2026-12-10T00:00:00.000Z");

function memory(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

const INPUT = {
  sku: "sta-099",
  name: "Highlighter",
  category: "Pens and pencils" as const,
  description: "Yellow",
  unit: "pack",
  packSize: 12,
  minLevel: 2,
  reorderLevel: 5,
  maxLevel: 20,
};

describe("catalog store", () => {
  test("seeds from the fixture and persists", () => {
    const storage = memory();
    const store = createCatalogStore({ storage, now: () => NOW });
    expect(store.list().length).toBeGreaterThan(0);
    const created = store.create(INPUT);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.data.sku).toBe("STA-099");

    const reloaded = createCatalogStore({ storage, now: () => NOW });
    expect(reloaded.get(created.data.id)?.name).toBe("Highlighter");
  });

  test("validates sku, name, unit, and levels", () => {
    const store = createCatalogStore({ storage: memory(), now: () => NOW });
    expect(store.create({ ...INPUT, sku: " " })).toEqual({ ok: false, code: "sku_required" });
    expect(store.create({ ...INPUT, name: "" })).toEqual({ ok: false, code: "name_required" });
    expect(store.create({ ...INPUT, unit: "" })).toEqual({ ok: false, code: "unit_required" });
    expect(store.create({ ...INPUT, minLevel: 9, reorderLevel: 5 })).toEqual({
      ok: false,
      code: "level_invalid",
    });
    expect(store.create({ ...INPUT, maxLevel: 1 })).toEqual({
      ok: false,
      code: "level_invalid",
    });
    expect(store.create({ ...INPUT, sku: "STA-002" })).toEqual({
      ok: false,
      code: "sku_taken",
    });
  });

  test("updates and deactivates without touching other items", () => {
    const store = createCatalogStore({ storage: memory(), now: () => NOW });
    const created = store.create(INPUT);
    if (!created.ok) throw new Error("create failed");
    const updated = store.update(created.data.id, {
      ...INPUT,
      name: "Highlighter Pens",
      reorderLevel: 8,
      maxLevel: 30,
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.data.name).toBe("Highlighter Pens");
    expect(updated.data.reorderLevel).toBe(8);
    expect(updated.data.sku).toBe("STA-099");

    expect(store.setActive(created.data.id, false)?.active).toBe(false);
    expect(store.list().filter((item) => !item.active)).toHaveLength(1);
  });

  test("activeItemIds excludes deactivated items", () => {
    const storage = memory();
    const store = createCatalogStore({ storage, now: () => NOW });
    const first = store.list()[0];
    store.setActive(first.id, false);
    // itemCatalog reads the real localStorage, so set the same snapshot there.
    window.localStorage.setItem("stationery.catalog.v1", JSON.stringify({ items: store.list() }));
    expect(inactiveItemIds().has(first.id)).toBe(true);
    window.localStorage.clear();
  });

  test("reset restores the fixture", () => {
    const store = createCatalogStore({ storage: memory(), now: () => NOW });
    store.create(INPUT);
    expect(store.reset().some((item) => item.name === "Highlighter")).toBe(false);
  });
});
