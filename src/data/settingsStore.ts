// Policy toggles for the demo. Persisted like the demo actor, so a choice
// survives reload and Reset demo data clears it. Q-01 is the only toggle with
// behaviour today; Q-04 and Q-07 join the store with their features.

import type { StorageLike } from "./requestStore";

export const DEFAULT_SETTINGS_STORAGE_KEY = "stationery.settings.v1";

export interface PolicySettings {
  branchStockTracking: boolean;
  stockCounts: boolean;
  emailNotifications: boolean;
}

export const DEFAULT_POLICY_SETTINGS: PolicySettings = {
  // Q-01 answered 2026-12-14: branches track their own physical stock.
  branchStockTracking: true,
  stockCounts: false,
  emailNotifications: false,
};

export type PolicyToggle = keyof PolicySettings;

interface Snapshot {
  settings: Partial<PolicySettings>;
}

export interface SettingsStore {
  get(): PolicySettings;
  set(key: PolicyToggle, value: boolean): PolicySettings;
  reset(): PolicySettings;
}

function defaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isSnapshot(value: unknown): value is Snapshot {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Snapshot).settings === "object" &&
    (value as Snapshot).settings !== null
  );
}

function merge(stored: Partial<PolicySettings> | null): PolicySettings {
  return {
    branchStockTracking:
      typeof stored?.branchStockTracking === "boolean"
        ? stored.branchStockTracking
        : DEFAULT_POLICY_SETTINGS.branchStockTracking,
    stockCounts:
      typeof stored?.stockCounts === "boolean"
        ? stored.stockCounts
        : DEFAULT_POLICY_SETTINGS.stockCounts,
    emailNotifications:
      typeof stored?.emailNotifications === "boolean"
        ? stored.emailNotifications
        : DEFAULT_POLICY_SETTINGS.emailNotifications,
  };
}

export function createSettingsStore(
  options: { storage?: StorageLike | null } = {},
): SettingsStore {
  const storage = options.storage === undefined ? defaultStorage() : options.storage;

  function load(): PolicySettings {
    const raw = storage?.getItem(DEFAULT_SETTINGS_STORAGE_KEY) ?? null;
    if (raw !== null) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (isSnapshot(parsed)) return merge(parsed.settings);
        return merge(null);
      } catch {
        // Fall through to the documented defaults.
      }
    }
    return merge(null);
  }

  let settings = load();

  function commit(next: PolicySettings): PolicySettings {
    settings = next;
    storage?.setItem(DEFAULT_SETTINGS_STORAGE_KEY, JSON.stringify({ settings: next }));
    return structuredClone(next);
  }

  return {
    get: () => structuredClone(settings),
    set(key, value) {
      return commit({ ...settings, [key]: value });
    },
    reset: () => commit(merge(null)),
  };
}

/** The saved toggles, for callers that only read one value. */
export function readPolicySettings(): PolicySettings {
  return createSettingsStore().get();
}
