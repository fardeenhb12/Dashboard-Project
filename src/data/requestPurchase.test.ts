import { describe, expect, test } from "vitest";
import type { Actor } from "../domain/access";
import type { PurchaseInput } from "../domain/purchase";
import { createCatalogStore } from "./catalogStore";
import { createRequestStore, type StorageLike } from "./requestStore";

const NOW = new Date("2026-12-13T06:00:00.000Z");

const ADMIN_MANAGER: Actor = {
  id: "admin-manager",
  name: "Admin Manager",
  role: "admin_inv_manager",
  officeId: "admin",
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

function purchase(overrides: Partial<PurchaseInput> = {}): PurchaseInput {
  return {
    itemId: "item-paper",
    quantity: 10,
    purchasedOn: "2026-12-12",
    reference: "PO-1001",
    ...overrides,
  };
}

function available(store: ReturnType<typeof createStore>) {
  return (
    store.listBalances("admin").find((row) => row.itemId === "item-paper")
      ?.available ?? null
  );
}

describe("purchase records", () => {
  test("an admin manager posts central stock and records the purchase", () => {
    const store = createStore();

    const result = store.recordPurchase(ADMIN_MANAGER, purchase());

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({
      officeId: "admin",
      itemId: "item-paper",
      quantity: 10,
      purchasedOn: "2026-12-12",
      reference: "PO-1001",
      actorId: "admin-manager",
      before: 120,
      after: 130,
    });
    expect(available(store)).toBe(130);

    const { ledger, purchases } = store.getSnapshot();
    expect(purchases).toHaveLength(1);
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      kind: "purchase",
      quantity: 10,
      reason: "PO-1001",
      before: 120,
      after: 130,
    });
  });

  test("only the admin inventory manager may record a purchase", () => {
    const store = createStore();
    for (const role of ["zone_inv_manager", "admin_approver", "sys_admin"] as const) {
      const result = store.recordPurchase(
        { ...ADMIN_MANAGER, role, officeId: role === "zone_inv_manager" ? "zone-north" : "admin" },
        purchase(),
      );
      expect(result).toEqual({ ok: false, code: "forbidden_role" });
    }
    expect(store.getSnapshot().purchases).toHaveLength(0);
  });

  test("refuses quantities that are not whole and positive", () => {
    const store = createStore();
    for (const quantity of [0, -3, 1.5]) {
      expect(store.recordPurchase(ADMIN_MANAGER, purchase({ quantity }))).toEqual({
        ok: false,
        code: "quantity_out_of_range",
      });
    }
    expect(available(store)).toBe(120);
  });

  test("refuses a blank reference", () => {
    const store = createStore();
    expect(store.recordPurchase(ADMIN_MANAGER, purchase({ reference: "   " }))).toEqual({
      ok: false,
      code: "reference_required",
    });
  });

  test("refuses impossible and future dates", () => {
    const store = createStore();
    for (const purchasedOn of ["2026-02-31", "2026-13-01", "2026-12-14", "12/12/2026"]) {
      expect(store.recordPurchase(ADMIN_MANAGER, purchase({ purchasedOn }))).toEqual({
        ok: false,
        code: "date_invalid",
      });
    }
    expect(store.getSnapshot().purchases).toHaveLength(0);
  });

  test("refuses items that are not in the active catalog", () => {
    const store = createStore();
    expect(store.recordPurchase(ADMIN_MANAGER, purchase({ itemId: "item-missing" }))).toEqual({
      ok: false,
      code: "not_found",
    });

    const catalog = createCatalogStore({ now: () => NOW });
    catalog.setActive("item-paper", false);
    try {
      expect(store.recordPurchase(ADMIN_MANAGER, purchase())).toEqual({
        ok: false,
        code: "not_found",
      });
    } finally {
      catalog.setActive("item-paper", true);
    }
  });
});
