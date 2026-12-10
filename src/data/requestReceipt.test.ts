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

function receiver(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "branch-receiver",
    name: "Branch Receiver",
    role: "br_receiver",
    officeId: "branch-south-1",
    approveBeyondAvailableStockAt: [],
    ...overrides,
  };
}

function createStore() {
  return createRequestStore({ now: () => NOW, storage: createMemoryStorage() });
}

const LINE = "l-disp-1";

function receipt(operationId: string, received: number, damaged = 0, tracking = false) {
  return {
    operationId,
    branchStockTracking: tracking,
    lines: [{ lineId: LINE, receivedQuantity: received, damagedQuantity: damaged }],
  };
}

function acceptShortage(operationId: string, reason = "Short shipment accepted") {
  return {
    operationId,
    lineId: LINE,
    reason,
    resolution: { type: "acceptShortage" as const },
  };
}

describe("confirmReceipt", () => {
  test("a partial receipt posts stock once and derives Partially Received", () => {
    const store = createStore();
    const result = store.confirmReceipt(receiver(), "req-dispatched", receipt("op-1", 3, 0, true));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Partially Received");
    expect(result.data.openDiscrepancyCount).toBe(1);
    expect(store.listBalances("branch-south-1")).toEqual([
      expect.objectContaining({ itemId: "item-tape", available: 3, damaged: 0 }),
    ]);
    expect(
      store.getSnapshot().ledger.filter((entry) => entry.kind === "receipt"),
    ).toHaveLength(1);
  });

  test("accepting the shortage completes without posting the missing units", () => {
    const store = createStore();
    store.confirmReceipt(receiver(), "req-dispatched", receipt("op-1", 3, 0, true));
    const result = store.resolveDiscrepancy(
      receiver(),
      "req-dispatched",
      acceptShortage("op-2"),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Completed");
    expect(result.data.lines[0].acceptedShortageQuantity).toBe(3);
    expect(result.data.receiptFinalizedAt).toBe(NOW.toISOString());
    expect(store.listBalances("branch-south-1")[0].available).toBe(3);
  });

  test("zero receipt keeps Dispatched until the total shortage is accepted", () => {
    const store = createStore();
    const zero = store.confirmReceipt(receiver(), "req-dispatched", receipt("op-1", 0));
    expect(zero.ok).toBe(true);
    if (!zero.ok) return;
    expect(zero.data.status).toBe("Dispatched");
    expect(zero.data.lines[0].receivedQuantity).toBe(0);

    const accepted = store.resolveDiscrepancy(
      receiver(),
      "req-dispatched",
      acceptShortage("op-2"),
    );
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;
    expect(accepted.data.status).toBe("Completed");
    expect(accepted.data.lines[0].receivedQuantity).toBe(0);
    expect(accepted.data.lines[0].acceptedShortageQuantity).toBe(6);
  });

  test("full receipt with damage stays Received until the damage is resolved", () => {
    const store = createStore();
    const received = store.confirmReceipt(
      receiver(),
      "req-dispatched",
      receipt("op-1", 6, 2, true),
    );
    expect(received.ok).toBe(true);
    if (!received.ok) return;
    expect(received.data.status).toBe("Received");
    expect(store.listBalances("branch-south-1")[0]).toMatchObject({
      available: 4,
      damaged: 2,
    });

    const resolved = store.resolveDiscrepancy(receiver(), "req-dispatched", {
      operationId: "op-2",
      lineId: LINE,
      reason: "Damaged units scrapped",
      resolution: { type: "stockAdjustment" },
      branchStockTracking: true,
    });
    expect(resolved.ok).toBe(true);
    if (!resolved.ok) return;
    expect(resolved.data.status).toBe("Completed");
    expect(store.listBalances("branch-south-1")[0].available).toBe(4);
  });

  test("Q-01 off posts no branch balance or ledger row", () => {
    const store = createStore();
    const result = store.confirmReceipt(
      receiver(),
      "req-dispatched",
      receipt("op-1", 6, 0, false),
    );
    expect(result.ok).toBe(true);
    expect(store.listBalances("branch-south-1")).toEqual([]);
  });

  test("cumulative retries post only the delta and replay adds nothing", () => {
    const store = createStore();
    const first = store.confirmReceipt(receiver(), "req-dispatched", receipt("op-1", 2, 0, true));
    expect(first.ok).toBe(true);
    const second = store.confirmReceipt(
      receiver(),
      "req-dispatched",
      receipt("op-2", 5, 0, true),
    );
    expect(second.ok).toBe(true);
    expect(store.listBalances("branch-south-1")[0].available).toBe(5);

    const eventsBefore = store.getRequest("req-dispatched")!.events.length;
    const replay = store.confirmReceipt(
      receiver(),
      "req-dispatched",
      receipt("op-2", 5, 0, true),
    );
    expect(replay.ok).toBe(true);
    expect(store.getRequest("req-dispatched")!.events.length).toBe(eventsBefore);
    expect(store.listBalances("branch-south-1")[0].available).toBe(5);

    expect(
      store.confirmReceipt(receiver(), "req-dispatched", receipt("op-2", 4, 0, true)),
    ).toEqual({ ok: false, code: "invalid_status" });
  });

  test("refuses receipt above dispatch and a second receipt after completion", () => {
    const store = createStore();
    expect(
      store.confirmReceipt(receiver(), "req-dispatched", receipt("op-1", 7)),
    ).toEqual({ ok: false, code: "receipt_exceeds_dispatch" });

    const done = store.confirmReceipt(receiver(), "req-dispatched", receipt("op-2", 6));
    expect(done.ok).toBe(true);
    expect(
      store.confirmReceipt(receiver(), "req-dispatched", receipt("op-3", 6)),
    ).toEqual({ ok: false, code: "invalid_status" });
  });

  test("only the receiving role at the receiving office may confirm", () => {
    const store = createStore();
    expect(
      store.confirmReceipt(receiver({ officeId: "branch-south-2" }), "req-dispatched", receipt("op-1", 1)),
    ).toEqual({ ok: false, code: "not_found" });
    expect(
      store.confirmReceipt(
        receiver({ role: "zone_approver", officeId: "zone-south" }),
        "req-dispatched",
        receipt("op-1", 1),
      ),
    ).toEqual({ ok: false, code: "forbidden_role" });
  });
});

describe("resolveDiscrepancy", () => {
  test("needs a reason and a matching open issue", () => {
    const store = createStore();
    store.confirmReceipt(receiver(), "req-dispatched", receipt("op-1", 3));

    expect(
      store.resolveDiscrepancy(receiver(), "req-dispatched", {
        ...acceptShortage("op-2"),
        reason: " ",
      }),
    ).toEqual({ ok: false, code: "reason_required" });

    expect(
      store.resolveDiscrepancy(receiver(), "req-dispatched", {
        operationId: "op-3",
        lineId: LINE,
        reason: "Nothing to adjust",
        resolution: { type: "stockAdjustment" },
      }),
    ).toEqual({ ok: false, code: "invalid_status" });
  });

  test("a branch adjustment with Q-01 off must use zero deltas", () => {
    const store = createStore();
    store.confirmReceipt(receiver(), "req-dispatched", receipt("op-1", 6, 1));

    expect(
      store.resolveDiscrepancy(receiver(), "req-dispatched", {
        operationId: "op-2",
        lineId: LINE,
        reason: "Scrap",
        resolution: { type: "stockAdjustment", adjustment: { availableDelta: -1, damagedDelta: 0 } },
      }),
    ).toEqual({ ok: false, code: "invalid_status" });
  });
});
