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

function manager(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "zone-north-manager",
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

function balance(store: ReturnType<typeof createStore>, officeId: string, itemId: string) {
  return store.listBalances(officeId).find((row) => row.itemId === itemId);
}

describe("prepareDispatch", () => {
  test("moves a fully reserved request to Ready for Dispatch", () => {
    const store = createStore();
    const result = store.prepareDispatch(manager(), "req-approved");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Ready for Dispatch");
    expect(result.data.dispatchPreparedAt).toBe(NOW.toISOString());
    expect(result.data.events.at(-1)?.action).toBe("dispatch_prepared");
  });

  test("refuses a request that is not fully reserved", () => {
    const store = createStore();
    expect(store.prepareDispatch(manager(), "req-awaiting")).toEqual({
      ok: false,
      code: "invalid_status",
    });
  });

  test("only the fulfilling inventory manager may prepare", () => {
    const store = createStore();
    expect(
      store.prepareDispatch(manager({ role: "zone_approver" }), "req-approved"),
    ).toEqual({ ok: false, code: "forbidden_role" });
    expect(
      store.prepareDispatch(manager({ officeId: "zone-south" }), "req-approved"),
    ).toEqual({ ok: false, code: "not_found" });
  });
});

describe("cancelPreparation", () => {
  test("returns to the decided status and keeps reservations", () => {
    const store = createStore();
    const result = store.cancelPreparation(manager(), "req-ready");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Approved");
    expect(result.data.dispatchPreparedAt).toBeNull();
    expect(result.data.lines[0].reservedQuantity).toBe(4);
    expect(result.data.events.at(-1)?.action).toBe("dispatch_preparation_cancelled");
  });

  test("refuses a request that was not prepared", () => {
    const store = createStore();
    expect(store.cancelPreparation(manager(), "req-approved")).toEqual({
      ok: false,
      code: "invalid_status",
    });
  });
});

describe("confirmDispatch", () => {
  test("ships every reserved unit and moves stock to dispatched", () => {
    const store = createStore();
    const before = balance(store, "zone-north", "item-clips");
    const result = store.confirmDispatch(manager(), "req-ready");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Dispatched");
    expect(result.data.dispatchedAt).toBe(NOW.toISOString());
    expect(result.data.lines[0]).toMatchObject({
      reservedQuantity: 4,
      dispatchedQuantity: 4,
    });
    expect(balance(store, "zone-north", "item-clips")).toMatchObject({
      reserved: (before?.reserved ?? 0) - 4,
      dispatched: (before?.dispatched ?? 0) + 4,
    });
    expect(
      store.getSnapshot().ledger.filter((entry) => entry.kind === "dispatch").at(-1),
    ).toMatchObject({ quantity: 4, itemId: "item-clips", requestId: "req-ready" });
  });

  test("cannot confirm before preparation", () => {
    const store = createStore();
    expect(store.confirmDispatch(manager(), "req-approved")).toEqual({
      ok: false,
      code: "invalid_status",
    });
  });

  test("a stale version is refused before any stock moves", () => {
    const store = createStore();
    const before = balance(store, "zone-north", "item-clips");
    expect(store.confirmDispatch(manager(), "req-ready", 99)).toEqual({
      ok: false,
      code: "stale_version",
    });
    expect(balance(store, "zone-north", "item-clips")).toEqual(before);
  });
});
