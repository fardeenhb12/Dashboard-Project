import { describe, expect, test } from "vitest";
import type { StorageLike } from "./requestStore";
import {
  createSettingsStore,
  DEFAULT_POLICY_SETTINGS,
  DEFAULT_SETTINGS_STORAGE_KEY,
} from "./settingsStore";

function memory(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

describe("settings store", () => {
  test("defaults every toggle to the documented value", () => {
    const store = createSettingsStore({ storage: memory() });
    expect(store.get()).toEqual(DEFAULT_POLICY_SETTINGS);
    expect(store.get().branchStockTracking).toBe(true);
  });

  test("persists a toggle and reloads it", () => {
    const storage = memory();
    const store = createSettingsStore({ storage });
    expect(store.set("branchStockTracking", false).branchStockTracking).toBe(false);

    const reloaded = createSettingsStore({ storage });
    expect(reloaded.get().branchStockTracking).toBe(false);
  });

  test("reset restores the documented defaults", () => {
    const storage = memory();
    const store = createSettingsStore({ storage });
    store.set("branchStockTracking", false);
    expect(store.reset()).toEqual(DEFAULT_POLICY_SETTINGS);
    expect(createSettingsStore({ storage }).get().branchStockTracking).toBe(true);
  });

  test("falls back to defaults when stored settings are unreadable", () => {
    const storage = memory();
    storage.setItem(DEFAULT_SETTINGS_STORAGE_KEY, "not json");
    expect(createSettingsStore({ storage }).get()).toEqual(DEFAULT_POLICY_SETTINGS);

    storage.setItem(DEFAULT_SETTINGS_STORAGE_KEY, JSON.stringify({ settings: { branchStockTracking: "yes" } }));
    expect(createSettingsStore({ storage }).get().branchStockTracking).toBe(true);
  });
});
