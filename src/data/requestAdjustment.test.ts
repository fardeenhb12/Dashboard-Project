import { describe, expect, test } from "vitest";
import type { Actor } from "../domain/access";
import { createRequestStore, type StorageLike } from "./requestStore";

const NOW = new Date("2026-12-13T06:00:00.000Z");

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

function actor(overrides: Partial<Actor>): Actor {
  return {
    id: "zone-manager",
    name: "Zone Manager",
    role: "zone_inv_manager",
    officeId: "zone-north",
    approveBeyondAvailableStockAt: [],
    ...overrides,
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

describe("stock adjustment", () => {
  test("a zone manager moves their zone's balance and records before and after", () => {
    const store = createStore();

    const result = store.adjustStock(actor({}), {
      officeId: "zone-north",
      itemId: "item-paper",
      delta: 5,
      reason: "Count correction after a miscount",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({
      officeId: "zone-north",
      itemId: "item-paper",
      kind: "adjustment",
      quantity: 5,
      actorId: "zone-manager",
      reason: "Count correction after a miscount",
      before: 24,
      after: 29,
    });
    expect(result.data.requestId).toBe("");
    expect(result.data.lineId).toBe("");
    expect(result.data.at).toBe(NOW.toISOString());
    expect(available(store, "zone-north", "item-paper")).toBe(29);
    expect(store.getSnapshot().ledger).toHaveLength(1);
  });

  test("an admin manager adjusts central stock", () => {
    const store = createStore();

    const result = store.adjustStock(
      actor({ id: "admin-manager", role: "admin_inv_manager", officeId: "admin" }),
      { officeId: "admin", itemId: "item-paper", delta: -2, reason: "Damaged ream" },
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.before).toBe(120);
    expect(result.data.after).toBe(118);
    expect(available(store, "admin", "item-paper")).toBe(118);
  });

  test("a zone manager cannot adjust another office", () => {
    const store = createStore();

    const result = store.adjustStock(actor({}), {
      officeId: "zone-south",
      itemId: "item-paper",
      delta: 1,
      reason: "Wrong office",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("forbidden_role");
    expect(store.getSnapshot().ledger).toHaveLength(0);
  });

  test("other roles are refused", () => {
    const store = createStore();

    for (const role of ["admin_approver", "zone_approver", "br_requester", "auditor", "sys_admin"] as const) {
      const result = store.adjustStock(
        actor({ role, officeId: role === "br_requester" ? "branch-north-1" : "admin" }),
        { officeId: role === "br_requester" ? "branch-north-1" : "admin", itemId: "item-paper", delta: 1, reason: "Peek" },
      );
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.code).toBe("forbidden_role");
    }
    expect(store.getSnapshot().ledger).toHaveLength(0);
  });

  test("a blank reason changes nothing", () => {
    const store = createStore();

    const result = store.adjustStock(actor({}), {
      officeId: "zone-north",
      itemId: "item-paper",
      delta: 5,
      reason: "   ",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("reason_required");
    expect(available(store, "zone-north", "item-paper")).toBe(24);
    expect(store.getSnapshot().ledger).toHaveLength(0);
  });

  test("zero, fractional, and below-zero deltas are refused", () => {
    const store = createStore();

    for (const delta of [0, 1.5, -25]) {
      const result = store.adjustStock(actor({}), {
        officeId: "zone-north",
        itemId: "item-paper",
        delta,
        reason: "Invalid delta",
      });
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.code).toBe("quantity_out_of_range");
    }
    expect(available(store, "zone-north", "item-paper")).toBe(24);
    expect(store.getSnapshot().ledger).toHaveLength(0);
  });

  test("an unknown item is refused", () => {
    const store = createStore();

    const result = store.adjustStock(actor({}), {
      officeId: "zone-north",
      itemId: "item-missing",
      delta: 1,
      reason: "No such item",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("not_found");
  });

  test("adjustments append and never rewrite earlier rows", () => {
    const store = createStore();
    const first = store.adjustStock(actor({}), {
      officeId: "zone-north",
      itemId: "item-paper",
      delta: 5,
      reason: "First",
    });
    if (!first.ok) throw new Error("first adjustment failed");
    const firstEntry = structuredClone(first.data);

    store.adjustStock(actor({}), {
      officeId: "zone-north",
      itemId: "item-paper",
      delta: -3,
      reason: "Second",
    });

    const ledger = store.getSnapshot().ledger;
    expect(ledger).toHaveLength(2);
    expect(ledger[0]).toEqual(firstEntry);
    expect(ledger[1]).toMatchObject({ before: 29, after: 26, quantity: -3 });
  });
});
