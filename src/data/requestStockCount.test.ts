import { describe, expect, test } from "vitest";
import type { Actor } from "../domain/access";
import { createRequestStore, type StorageLike } from "./requestStore";

const NOW = new Date("2026-12-13T06:00:00.000Z");

const ADMIN_MANAGER: Actor = {
  id: "admin-manager",
  name: "Admin Manager",
  role: "admin_inv_manager",
  officeId: "admin",
  approveBeyondAvailableStockAt: [],
};

const ZONE_MANAGER: Actor = {
  id: "zone-manager",
  name: "Zone Manager",
  role: "zone_inv_manager",
  officeId: "zone-north",
  approveBeyondAvailableStockAt: [],
};

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

function createStore() {
  return createRequestStore({ now: () => NOW, storage: createMemoryStorage() });
}

function available(store: ReturnType<typeof createStore>, officeId: string, itemId: string) {
  return (
    store.listBalances(officeId).find((row) => row.itemId === itemId)?.available ?? null
  );
}

describe("stock counts", () => {
  test("a variance posts a reasoned adjustment and keeps the session", () => {
    const store = createStore();

    const result = store.completeStockCount(ADMIN_MANAGER, {
      officeId: "admin",
      lines: [{ itemId: "item-paper", counted: 118 }],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({
      officeId: "admin",
      actorId: "admin-manager",
      at: NOW.toISOString(),
      lines: [{ itemId: "item-paper", expected: 120, counted: 118, variance: -2 }],
    });
    expect(available(store, "admin", "item-paper")).toBe(118);

    const { ledger, stockCounts } = store.getSnapshot();
    expect(stockCounts).toHaveLength(1);
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      kind: "adjustment",
      itemId: "item-paper",
      quantity: -2,
      reason: "Stock count variance",
      before: 120,
      after: 118,
    });
  });

  test("a count with no difference writes no ledger row", () => {
    const store = createStore();

    const result = store.completeStockCount(ADMIN_MANAGER, {
      officeId: "admin",
      lines: [{ itemId: "item-paper", counted: 120 }],
    });

    expect(result.ok).toBe(true);
    expect(store.getSnapshot().ledger).toHaveLength(0);
    expect(store.getSnapshot().stockCounts[0].lines[0].variance).toBe(0);
  });

  test("only variances post when several items are counted", () => {
    const store = createStore();

    const result = store.completeStockCount(ZONE_MANAGER, {
      officeId: "zone-north",
      lines: [
        { itemId: "item-paper", counted: 24 },
        { itemId: "item-notebook", counted: 1 },
      ],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.lines.map((line) => line.variance)).toEqual([0, expect.any(Number)]);
    expect(
      store.getSnapshot().ledger.filter((entry) => entry.reason === "Stock count variance"),
    ).toHaveLength(1);
  });

  test("counts survive a reload of the persisted snapshot", () => {
    const storage = createMemoryStorage();
    const store = createRequestStore({ now: () => NOW, storage });
    store.completeStockCount(ADMIN_MANAGER, {
      officeId: "admin",
      lines: [{ itemId: "item-paper", counted: 121 }],
    });

    const reloaded = createRequestStore({ now: () => NOW, storage });
    expect(reloaded.getSnapshot().stockCounts).toHaveLength(1);
    expect(available(reloaded, "admin", "item-paper")).toBe(121);
  });

  test("refuses roles outside the adjustment boundary", () => {
    const store = createStore();
    const lines = [{ itemId: "item-paper", counted: 1 }];
    expect(
      store.completeStockCount({ ...ADMIN_MANAGER, role: "admin_approver" }, {
        officeId: "admin",
        lines,
      }),
    ).toEqual({ ok: false, code: "forbidden_role" });
    expect(store.completeStockCount(ZONE_MANAGER, { officeId: "zone-south", lines })).toEqual({
      ok: false,
      code: "forbidden_role",
    });
    expect(store.getSnapshot().stockCounts).toHaveLength(0);
  });

  test("refuses unknown items, bad counts, and empty lines", () => {
    const store = createStore();
    const officeId = "admin";
    expect(
      store.completeStockCount(ADMIN_MANAGER, {
        officeId,
        lines: [{ itemId: "item-missing", counted: 1 }],
      }),
    ).toEqual({ ok: false, code: "not_found" });
    for (const counted of [-1, 1.5]) {
      expect(
        store.completeStockCount(ADMIN_MANAGER, {
          officeId,
          lines: [{ itemId: "item-paper", counted }],
        }),
      ).toEqual({ ok: false, code: "quantity_out_of_range" });
    }
    expect(store.completeStockCount(ADMIN_MANAGER, { officeId, lines: [] })).toEqual({
      ok: false,
      code: "count_empty",
    });
    expect(store.getSnapshot().stockCounts).toHaveLength(0);
  });
});
