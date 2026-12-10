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

describe("replenishment", () => {
  test("a zone manager raises a linked replenishment to Admin", () => {
    const store = createStore();
    const created = store.createDraft(manager(), {
      kind: "replenishment",
      lines: [{ itemId: "item-pens", requestedQuantity: 5 }],
      justification: "Shortfall from ST-REQ-2026-00004",
      linkedRequestId: "req-partial",
    });

    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.data.kind).toBe("replenishment");
    expect(created.data.fromOfficeId).toBe("zone-north");
    expect(created.data.toOfficeId).toBe("admin");
    expect(created.data.linkedRequestId).toBe("req-partial");

    const submitted = store.submit(manager(), created.data.id);
    expect(submitted.ok).toBe(true);
    if (!submitted.ok) return;

    const admin = manager({ id: "admin-approver-1", role: "admin_approver", officeId: "admin" });
    expect(store.listVisibleRequests(admin).some((request) => request.id === created.data.id)).toBe(
      true,
    );
  });

  test("Admin decides a replenishment and reserves central stock", () => {
    const store = createStore();
    const created = store.createDraft(manager(), {
      kind: "replenishment",
      lines: [{ itemId: "item-pens", requestedQuantity: 5 }],
      justification: "Zone shortfall",
      linkedRequestId: "req-partial",
    });
    if (!created.ok) throw new Error("create failed");
    const submitted = store.submit(manager(), created.data.id);
    if (!submitted.ok) throw new Error("submit failed");

    const result = store.decide(
      manager({ id: "admin-approver-1", role: "admin_approver", officeId: "admin" }),
      created.data.id,
      [{ lineId: submitted.data.lines[0].id, approvedQuantity: 5 }],
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Approved");

    const adminPens = store
      .listBalances("admin")
      .find((row) => row.itemId === "item-pens")!;
    expect(adminPens).toMatchObject({ available: 75, reserved: 10 });
  });

  test("a zone approver cannot raise a replenishment", () => {
    const store = createStore();
    expect(
      store.createDraft(manager({ role: "zone_approver" }), {
        kind: "replenishment",
        lines: [{ itemId: "item-pens", requestedQuantity: 5 }],
        justification: "Shortfall",
      }),
    ).toEqual({ ok: false, code: "forbidden_role" });
  });
});
