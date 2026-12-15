import { describe, expect, test } from "vitest";
import type { Actor } from "../domain/access";
import { createRequestStore, type StorageLike } from "./requestStore";

const NOW = new Date("2026-12-10T06:00:00.000Z");

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

function actor(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "user-bn1-req",
    name: "Requester",
    role: "br_requester",
    officeId: "branch-north-1",
    approveBeyondAvailableStockAt: [],
    ...overrides,
  };
}

function createStore() {
  return createRequestStore({ now: () => NOW, storage: createMemoryStorage() });
}

function balance(
  store: ReturnType<typeof createStore>,
  officeId: string,
  itemId: string,
) {
  return store.listBalances(officeId).find((row) => row.itemId === itemId);
}

describe("cancel", () => {
  test("the requester cancels a submitted request with a reason", () => {
    const store = createStore();
    const result = store.cancel(actor(), "req-submitted", "No longer needed");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Cancelled");
    expect(result.data.cancelledAt).toBe(NOW.toISOString());
    expect(result.data.events.at(-1)).toMatchObject({
      action: "cancelled",
      reason: "No longer needed",
    });
  });

  test("cancelling before dispatch releases every reservation", () => {
    const store = createStore();
    const before = balance(store, "zone-north", "item-clips");
    const manager = actor({ role: "zone_inv_manager", officeId: "zone-north" });
    const result = store.cancel(manager, "req-ready", "Stock reallocated");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Cancelled");
    expect(result.data.lines[0].reservedQuantity).toBe(0);
    expect(balance(store, "zone-north", "item-clips")).toMatchObject({
      available: (before?.available ?? 0) + 4,
      reserved: (before?.reserved ?? 0) - 4,
    });
    expect(
      store
        .getSnapshot()
        .ledger.filter((entry) => entry.kind === "release")
        .at(-1),
    ).toMatchObject({ quantity: 4, reason: "Stock reallocated" });
  });

  test("the fulfilling office cancels an approved request", () => {
    const store = createStore();
    const manager = actor({ role: "zone_inv_manager", officeId: "zone-north" });
    const result = store.cancel(manager, "req-approved", "Cannot serve this month");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Cancelled");
  });

  test("a colleague at the same branch cannot cancel another person's request", () => {
    const store = createStore();
    const colleague = actor({ id: "other-branch-person" });
    expect(store.cancel(colleague, "req-submitted", "Not mine")).toEqual({
      ok: false,
      code: "forbidden_role",
    });
  });

  test("fulfilling office cannot cancel a Submitted or Under Review request before decision", () => {
    const store = createStore();
    const zoneMgr = actor({
      id: "user-zn-mgr",
      role: "zone_inv_manager",
      officeId: "zone-north",
    });
    expect(store.cancel(zoneMgr, "req-submitted", "Use reject instead")).toEqual({
      ok: false,
      code: "forbidden_role",
    });
  });

  test("needs a reason and refuses drafts, dispatched, and final requests", () => {
    const store = createStore();
    expect(store.cancel(actor(), "req-submitted", "  ")).toEqual({
      ok: false,
      code: "reason_required",
    });
    expect(store.cancel(actor(), "req-draft", "Change of plan")).toEqual({
      ok: false,
      code: "invalid_status",
    });
    expect(
      store.cancel(
        actor({ role: "zone_inv_manager", officeId: "zone-south" }),
        "req-dispatched",
        "Too late",
      ),
    ).toEqual({ ok: false, code: "invalid_status" });
  });

  test("cancelled is terminal and the reference is not reused", () => {
    const store = createStore();
    const first = store.cancel(actor(), "req-submitted", "Plan changed");
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    expect(store.cancel(actor(), "req-submitted", "Again")).toEqual({
      ok: false,
      code: "invalid_status",
    });
    expect(store.getRequest("req-submitted")?.reference).toBe(first.data.reference);
  });
});
