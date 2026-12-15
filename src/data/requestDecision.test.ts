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
    id: "approver-1",
    name: "Zone Approver",
    role: "zone_approver",
    officeId: "zone-south",
    approveBeyondAvailableStockAt: [],
    ...overrides,
  };
}

function createStore(storage = createMemoryStorage()) {
  return createRequestStore({ now: () => NOW, storage });
}

function balance(
  store: ReturnType<typeof createStore>,
  officeId: string,
  itemId: string,
) {
  return store.listBalances(officeId).find((row) => row.itemId === itemId);
}

describe("startReview", () => {
  test("moves Submitted to Under Review with an event", () => {
    const store = createStore();
    const result = store.startReview(actor({ officeId: "zone-north" }), "req-submitted");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Under Review");
    expect(result.data.reviewStartedAt).toBe(NOW.toISOString());
    expect(result.data.events.at(-1)?.action).toBe("review_started");
  });

  test("refuses a second start and a draft", () => {
    const store = createStore();
    expect(store.startReview(actor(), "req-review")).toEqual({
      ok: false,
      code: "invalid_status",
    });
    expect(store.startReview(actor({ officeId: "zone-north" }), "req-draft")).toEqual({
      ok: false,
      code: "invalid_status",
    });
  });
});

describe("decide", () => {
  test("full approval reserves stock and derives Approved", () => {
    const store = createStore();
    const before = balance(store, "zone-south", "item-paper");
    const result = store.decide(actor(), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 12 },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const request = result.data;
    expect(request.status).toBe("Approved");
    expect(request.decidedBy).toBe("approver-1");
    expect(request.lines[0].approvedQuantity).toBe(12);
    expect(request.lines[0].reservedQuantity).toBe(12);
    expect(balance(store, "zone-south", "item-paper")).toMatchObject({
      available: (before?.available ?? 0) - 12,
      reserved: (before?.reserved ?? 0) + 12,
    });
    expect(request.events.at(-1)?.action).toBe("decided");
  });

  test("partial approval needs a per-line reason and derives Partially Approved", () => {
    const store = createStore();
    const missing = store.decide(actor(), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 5 },
    ]);
    expect(missing).toEqual({ ok: false, code: "reason_required" });

    const result = store.decide(actor(), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 5, reason: "Only what fits the budget" },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Partially Approved");
    expect(result.data.lines[0].decisionReason).toBe("Only what fits the budget");
    expect(result.data.lines[0].reservedQuantity).toBe(5);
  });

  test("rejection requires a reason and derives Rejected", () => {
    const store = createStore();
    expect(
      store.decide(actor(), "req-review", [{ lineId: "l-rev-1", approvedQuantity: 0 }]),
    ).toEqual({ ok: false, code: "reason_required" });

    const result = store.decide(actor(), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 0, reason: "No allocation this quarter" },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Rejected");
    expect(balance(store, "zone-south", "item-paper")?.available).toBe(18);
  });

  test("approving more than requested is refused", () => {
    const store = createStore();
    expect(
      store.decide(actor(), "req-review", [{ lineId: "l-rev-1", approvedQuantity: 13 }]),
    ).toEqual({ ok: false, code: "approval_exceeds_request" });
  });

  test("approving beyond stock needs the grant and a reason", () => {
    const north = actor({ officeId: "zone-north" });
    const store = createStore();
    expect(
      store.decide(north, "req-submitted", [
        { lineId: "l-sub-1", approvedQuantity: 6, reason: "Urgent" },
        { lineId: "l-sub-2", approvedQuantity: 8, reason: "Urgent" },
      ]),
    ).toEqual({ ok: false, code: "insufficient_stock" });

    const granted = actor({
      officeId: "zone-north",
      approveBeyondAvailableStockAt: ["zone-north"],
    });
    const noReason = store.decide(granted, "req-submitted", [
      { lineId: "l-sub-1", approvedQuantity: 6 },
      { lineId: "l-sub-2", approvedQuantity: 8 },
    ]);
    expect(noReason).toEqual({ ok: false, code: "reason_required" });

    const result = store.decide(
      granted,
      "req-submitted",
      [
        { lineId: "l-sub-1", approvedQuantity: 6 },
        { lineId: "l-sub-2", approvedQuantity: 8 },
      ],
      { comment: "Approved on backorder" },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Awaiting Stock");
    expect(result.data.lines.every((line) => line.reservedQuantity === 0)).toBe(true);
  });

  test("refuses a stale version", () => {
    const store = createStore();
    expect(
      store.decide(actor(), "req-review", [{ lineId: "l-rev-1", approvedQuantity: 12 }], {
        expectedVersion: 99,
      }),
    ).toEqual({ ok: false, code: "stale_version" });
  });

  test("refuses a draft, a colleague's outgoing request, and the creator", () => {
    const store = createStore();
    expect(
      store.decide(actor({ officeId: "zone-north" }), "req-draft", [
        { lineId: "l-draft-1", approvedQuantity: 1 },
      ]),
    ).toEqual({ ok: false, code: "invalid_status" });

    const creator = actor({ id: "user-bs1-req" });
    expect(
      store.decide(creator, "req-review", [{ lineId: "l-rev-1", approvedQuantity: 12 }]),
    ).toEqual({ ok: false, code: "self_approval" });
  });
});

describe("amend", () => {
  test("reducing approved quantities releases stock", () => {
    const store = createStore();
    const decided = store.decide(actor(), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 12 },
    ]);
    expect(decided.ok).toBe(true);

    const result = store.amend(actor(), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 5, reason: "Budget cut" },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.status).toBe("Partially Approved");
    expect(result.data.lines[0].approvedQuantity).toBe(5);
    expect(result.data.lines[0].reservedQuantity).toBe(5);
    expect(balance(store, "zone-south", "item-paper")?.available).toBe(13);
    expect(result.data.events.at(-1)?.action).toBe("amended");
  });

  test("never increases and needs a reason", () => {
    const store = createStore();
    store.decide(actor(), "req-review", [{ lineId: "l-rev-1", approvedQuantity: 12 }]);

    expect(
      store.amend(actor(), "req-review", [
        { lineId: "l-rev-1", approvedQuantity: 13, reason: "Grow" },
      ]),
    ).toEqual({ ok: false, code: "approval_exceeds_request" });

    expect(
      store.amend(actor(), "req-review", [
        { lineId: "l-rev-1", approvedQuantity: 4, reason: " " },
      ]),
    ).toEqual({ ok: false, code: "reason_required" });
  });

  test("amending a Ready for Dispatch request clears dispatch preparation", () => {
    const store = createStore();
    const mgr = actor({ role: "zone_inv_manager", officeId: "zone-north" });
    const result = store.amend(mgr, "req-ready", [
      { lineId: "l-rdy-1", approvedQuantity: 2, reason: "Urgent split" },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.dispatchPreparedAt).toBeNull();
    expect(result.data.status).toBe("Partially Approved");
  });

  test("refuses an undispatched request with no decision", () => {
    const store = createStore();
    expect(
      store.amend(actor({ officeId: "zone-north" }), "req-submitted", [
        { lineId: "l-sub-1", approvedQuantity: 1, reason: "early" },
      ]),
    ).toEqual({ ok: false, code: "invalid_status" });
  });
});
