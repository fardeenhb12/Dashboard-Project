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
    id: "manager-1",
    name: "Zone Manager",
    role: "zone_inv_manager",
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

describe("reservation ledger", () => {
  test("a decision writes one reserve entry per served line", () => {
    const store = createStore();
    const result = store.decide(actor({ role: "zone_approver" }), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 12 },
    ]);
    expect(result.ok).toBe(true);

    const ledger = store.getSnapshot().ledger;
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      officeId: "zone-south",
      itemId: "item-paper",
      requestId: "req-review",
      lineId: "l-rev-1",
      kind: "reserve",
      quantity: 12,
      actorId: "manager-1",
    });
  });

  test("an amendment releases stock and logs the reason", () => {
    const store = createStore();
    store.decide(actor({ role: "zone_approver" }), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 12 },
    ]);
    const result = store.amend(actor(), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 5, reason: "Budget cut" },
    ]);
    expect(result.ok).toBe(true);

    const releases = store
      .getSnapshot()
      .ledger.filter((entry) => entry.kind === "release");
    expect(releases).toHaveLength(1);
    expect(releases[0]).toMatchObject({ quantity: 7, reason: "Budget cut" });
    expect(balance(store, "zone-south", "item-paper")?.available).toBe(13);
  });
});

describe("reserveAvailable", () => {
  test("serves an Awaiting Stock request when stock arrives", () => {
    const granted = actor({
      role: "zone_approver",
      officeId: "zone-north",
      approveBeyondAvailableStockAt: ["zone-north"],
    });
    const store = createStore();
    const decided = store.decide(
      granted,
      "req-submitted",
      [
        { lineId: "l-sub-1", approvedQuantity: 6 },
        { lineId: "l-sub-2", approvedQuantity: 8 },
      ],
      { comment: "Approved on backorder" },
    );
    expect(decided.ok).toBe(true);
    if (!decided.ok) return;
    expect(decided.data.status).toBe("Awaiting Stock");

    const snapshot = store.getSnapshot();
    const pens = snapshot.balances.find(
      (row) => row.officeId === "zone-north" && row.itemId === "item-pens",
    )!;
    pens.available = 4;
    store.replaceSnapshot(snapshot);

    const result = store.reserveAvailable(
      actor({ officeId: "zone-north" }),
      "req-submitted",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const pensLine = result.data.lines.find((line) => line.id === "l-sub-1")!;
    expect(pensLine.reservedQuantity).toBe(4);
    expect(result.data.status).toBe("Awaiting Stock");

    const snap2 = store.getSnapshot();
    const nb =
      snap2.balances.find(
        (row) => row.officeId === "zone-north" && row.itemId === "item-notebook",
      ) ??
      (() => {
        const created = {
          officeId: "zone-north",
          itemId: "item-notebook",
          available: 0,
          reserved: 0,
          dispatched: 0,
          damaged: 0,
        };
        snap2.balances.push(created);
        return created;
      })();
    const pens2 = snap2.balances.find(
      (row) => row.officeId === "zone-north" && row.itemId === "item-pens",
    )!;
    pens2.available = 2;
    nb.available = 8;
    store.replaceSnapshot(snap2);

    const cleared = store.reserveAvailable(
      actor({ officeId: "zone-north" }),
      "req-submitted",
    );
    expect(cleared.ok).toBe(true);
    if (!cleared.ok) return;
    expect(cleared.data.status).toBe("Approved");
    expect(cleared.data.events.at(-1)).toMatchObject({
      action: "reservation_changed",
      fromStatus: "Awaiting Stock",
      toStatus: "Approved",
    });
  });

  test("is refused when no stock moved", () => {
    const granted = actor({
      role: "zone_approver",
      officeId: "zone-north",
      approveBeyondAvailableStockAt: ["zone-north"],
    });
    const store = createStore();
    store.decide(
      granted,
      "req-submitted",
      [
        { lineId: "l-sub-1", approvedQuantity: 6 },
        { lineId: "l-sub-2", approvedQuantity: 8 },
      ],
      { comment: "Backorder" },
    );

    expect(
      store.reserveAvailable(actor({ officeId: "zone-north" }), "req-submitted"),
    ).toEqual({
      ok: false,
      code: "invalid_status",
    });
  });
});

describe("manual release", () => {
  test("returns reserved stock to available with a reason", () => {
    const store = createStore();
    store.decide(actor({ role: "zone_approver" }), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 12 },
    ]);

    const result = store.releaseReservation(
      actor(),
      "req-review",
      "l-rev-1",
      2,
      "Shelf damage",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.lines[0].reservedQuantity).toBe(10);
    expect(result.data.status).toBe("Awaiting Stock");
    expect(result.data.events.at(-1)).toMatchObject({
      action: "reservation_changed",
      fromStatus: "Approved",
      toStatus: "Awaiting Stock",
    });
    expect(balance(store, "zone-south", "item-paper")?.available).toBe(8);
    expect(
      store
        .getSnapshot()
        .ledger.filter((entry) => entry.kind === "release")
        .at(-1),
    ).toMatchObject({ quantity: 2, reason: "Shelf damage" });
  });

  test("releasing on Ready for Dispatch clears dispatch preparation", () => {
    const store = createStore();
    const north = actor({ officeId: "zone-north" });
    const result = store.releaseReservation(
      north,
      "req-ready",
      "l-rdy-1",
      1,
      "Damaged on shelf",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.dispatchPreparedAt).toBeNull();
    expect(result.data.status).toBe("Awaiting Stock");
    expect(result.data.events.at(-1)).toMatchObject({
      action: "reservation_changed",
      fromStatus: "Ready for Dispatch",
      toStatus: "Awaiting Stock",
    });
  });

  test("needs a reason and cannot release more than reserved", () => {
    const store = createStore();
    store.decide(actor({ role: "zone_approver" }), "req-review", [
      { lineId: "l-rev-1", approvedQuantity: 12 },
    ]);

    expect(store.releaseReservation(actor(), "req-review", "l-rev-1", 2, " ")).toEqual({
      ok: false,
      code: "reason_required",
    });
    expect(
      store.releaseReservation(actor(), "req-review", "l-rev-1", 13, "Too many"),
    ).toEqual({
      ok: false,
      code: "quantity_out_of_range",
    });
  });
});

describe("scarcity", () => {
  test("two requests never hold the same unit", () => {
    const store = createStore();
    const requester = actor({
      id: "requester-x",
      role: "br_requester",
      officeId: "branch-south-1",
    });

    function draftAndSubmit(): string {
      const created = store.createDraft(requester, {
        kind: "branch",
        lines: [{ itemId: "item-paper", requestedQuantity: 12 }],
        justification: "Bulk paper",
      });
      if (!created.ok) throw new Error("create failed");
      const submitted = store.submit(requester, created.data.id);
      if (!submitted.ok) throw new Error("submit failed");
      return submitted.data.id;
    }

    const first = draftAndSubmit();
    const second = draftAndSubmit();
    const approver = actor({ role: "zone_approver" });

    const decidedFirst = store.decide(approver, first, [
      { lineId: store.getRequest(first)!.lines[0].id, approvedQuantity: 12 },
    ]);
    expect(decidedFirst.ok).toBe(true);

    const decidedSecond = store.decide(
      actor({ role: "zone_approver", approveBeyondAvailableStockAt: ["zone-south"] }),
      second,
      [{ lineId: store.getRequest(second)!.lines[0].id, approvedQuantity: 12 }],
      { comment: "Approved on backorder" },
    );
    expect(decidedSecond.ok).toBe(true);
    if (!decidedSecond.ok) return;

    expect(decidedSecond.data.status).toBe("Awaiting Stock");
    expect(decidedSecond.data.lines[0].reservedQuantity).toBe(6);
    expect(balance(store, "zone-south", "item-paper")).toMatchObject({
      available: 0,
      reserved: 18,
    });
  });
});
