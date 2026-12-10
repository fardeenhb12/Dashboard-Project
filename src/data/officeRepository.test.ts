import { describe, expect, test, vi } from "vitest";
import type {
  OfficeFixture,
  OfficeQuery,
  OfficeRequest,
  OfficeSnapshot,
} from "../domain/officeDashboard";
import { createMockOfficeRepository } from "./officeRepository";
import { createOfficeFixture } from "./officeFixture";
import { DAY_MS } from "./time";

const NOW = new Date("2026-12-09T12:00:00Z");
function query(role: "zone" | "branch" = "zone", officeId = "zone-north"): OfficeQuery {
  return {
    role,
    officeId,
    branchStockTracking: false,
    from: "2026-12-02T12:00:00Z",
    to: NOW.toISOString(),
    rangeDays: 7,
  };
}
function request(
  id: string,
  status: OfficeRequest["status"],
  fromOfficeId = "branch-north-1",
  toOfficeId = "zone-north",
): OfficeRequest {
  return {
    id,
    reference: id,
    status,
    fromOfficeId,
    toOfficeId,
    submittedAt: "2026-12-08T12:00:00Z",
    itemCount: 2,
  };
}
function fixture(): OfficeFixture {
  return {
    items: [
      {
        id: "a",
        officeId: "zone-north",
        sku: "P1",
        name: "Paper",
        category: "Other",
        available: 10,
        reorderLevel: 5,
        unit: "packs",
      },
      {
        id: "b",
        officeId: "zone-north",
        sku: "P2",
        name: "Pens",
        category: "Other",
        available: 0,
        reorderLevel: 4,
        unit: "boxes",
      },
      {
        id: "c",
        officeId: "zone-south",
        sku: "P3",
        name: "Foreign stock",
        category: "Other",
        available: 999,
        reorderLevel: 1000,
        unit: "units",
      },
      {
        id: "d",
        officeId: "branch-north-1",
        sku: "P1",
        name: "Paper",
        category: "Other",
        available: 2,
        reorderLevel: 3,
        unit: "packs",
      },
      {
        id: "e",
        officeId: "branch-north-2",
        sku: "P4",
        name: "Sibling stock",
        category: "Other",
        available: 888,
        reorderLevel: 999,
        unit: "units",
      },
    ],
    requests: [
      request("N-PENDING", "Submitted"),
      request("N-REVIEW", "Under Review"),
      request("N-APPROVED", "Approved"),
      request("N-PARTIAL", "Partially Approved"),
      request("N-DISPATCH", "Dispatched"),
      request("N-PARTIAL-RECEIPT", "Partially Received"),
      request("N-REJECT", "Rejected"),
      request("N-CANCEL", "Cancelled"),
      request("N-DRAFT", "Draft"),
      request("N-AWAIT", "Awaiting Stock"),
      request("N-READY", "Ready for Dispatch"),
      request("N-COMPLETE", "Completed"),
      request("N-RECEIVED", "Received"),
      request("SIBLING", "Submitted", "branch-north-2"),
      request("FOREIGN", "Submitted", "branch-south-1", "zone-south"),
      request("REPLENISH", "Submitted", "zone-north", "admin"),
    ],
    deliveries: [
      {
        id: "late",
        reference: "ADMIN-LATE",
        fromOfficeId: "admin",
        toOfficeId: "zone-north",
        status: "Dispatched",
        expectedDeliveryAt: "2026-12-08T12:00:00Z",
        receivedAt: null,
      },
      {
        id: "due",
        reference: "DUE-NOW",
        fromOfficeId: "admin",
        toOfficeId: "zone-north",
        status: "Dispatched",
        expectedDeliveryAt: NOW.toISOString(),
        receivedAt: null,
      },
      {
        id: "undated",
        reference: "NO-DATE",
        fromOfficeId: "admin",
        toOfficeId: "zone-north",
        status: "Dispatched",
        expectedDeliveryAt: null,
        receivedAt: null,
      },
      {
        id: "received",
        reference: "RECEIVED",
        fromOfficeId: "admin",
        toOfficeId: "zone-north",
        status: "Received",
        expectedDeliveryAt: "2026-12-01T12:00:00Z",
        receivedAt: NOW.toISOString(),
      },
      {
        id: "foreign",
        reference: "FOREIGN",
        fromOfficeId: "admin",
        toOfficeId: "zone-south",
        status: "Dispatched",
        expectedDeliveryAt: "2026-12-01T12:00:00Z",
        receivedAt: null,
      },
      {
        id: "branch",
        reference: "BRANCH-LATE",
        fromOfficeId: "zone-north",
        toOfficeId: "branch-north-1",
        status: "Partially Received",
        expectedDeliveryAt: "2026-12-07T12:00:00Z",
        receivedAt: null,
      },
    ],
    transactions: [
      {
        id: "n",
        officeId: "zone-north",
        occurredAt: "2026-12-08T12:00:00Z",
        itemId: "a",
        itemName: "Paper",
        zoneId: "zone-north",
        zoneName: "North Zone",
        quantity: 10,
        direction: "in",
      },
      {
        id: "s",
        officeId: "zone-south",
        occurredAt: "2026-12-08T12:00:00Z",
        itemId: "c",
        itemName: "Foreign stock",
        zoneId: "zone-south",
        zoneName: "South Zone",
        quantity: 999,
        direction: "in",
      },
      {
        id: "b",
        officeId: "branch-north-1",
        occurredAt: "2026-12-08T12:00:00Z",
        itemId: "d",
        itemName: "Paper",
        zoneId: "zone-north",
        zoneName: "North Zone",
        quantity: 2,
        direction: "in",
      },
    ],
  };
}
function counts(snapshot: OfficeSnapshot) {
  return Object.fromEntries(
    snapshot.indicators.map((r) => [r.id, "error" in r ? "error" : r.value]),
  );
}

describe("office repository", () => {
  test("Zone counts only local balances and incoming branch requests, not replenishment", async () => {
    const result = await createMockOfficeRepository({
      now: NOW,
      fixture: fixture(),
    }).getSnapshot(query());
    expect(counts(result)).toEqual({
      totalItems: 2,
      availableStock: 10,
      lowStock: 1,
      pendingRequests: 3,
      approvedRequests: 2,
      dispatchedRequests: 2,
      outstandingDeliveries: 1,
    });
    expect(result.replenishmentRequests.map((r) => r.reference)).toEqual(["REPLENISH"]);
    expect(result.recentTransactions.map((r) => r.id)).toEqual(["n"]);
    expect(result.incomingDeliveries.map((r) => r.reference)).toEqual([
      "ADMIN-LATE",
      "DUE-NOW",
      "NO-DATE",
    ]);
    expect(result.attention.overdue.map((r) => r.reference)).toEqual(["ADMIN-LATE"]);
  });

  test("Branch excludes sibling data; stock off removes balances, low-stock and ledger", async () => {
    const repo = createMockOfficeRepository({ now: NOW, fixture: fixture() });
    const off = await repo.getSnapshot(query("branch", "branch-north-1"));
    expect(counts(off)).toEqual({
      pendingRequests: 2,
      approvedRequests: 2,
      dispatchedRequests: 2,
      outstandingDeliveries: 1,
    });
    expect(off.recentRequests.every((r) => r.fromOfficeId === "branch-north-1")).toBe(
      true,
    );
    expect(off.recentRequests.some((r) => r.reference === "SIBLING")).toBe(false);
    expect(off.recentTransactions).toEqual([]);
    expect(off.attention.lowStock).toEqual([]);
    const on = await repo.getSnapshot({
      ...query("branch", "branch-north-1"),
      branchStockTracking: true,
    });
    expect(counts(on)).toEqual({
      totalItems: 1,
      availableStock: 2,
      lowStock: 1,
      pendingRequests: 2,
      approvedRequests: 2,
      dispatchedRequests: 2,
      outstandingDeliveries: 1,
    });
    expect(on.recentTransactions.map((r) => r.id)).toEqual(["b"]);
  });

  test("empty offices return zeros; an individual failed card does not remove panels", async () => {
    const result = await createMockOfficeRepository({
      now: NOW,
      fixture: fixture(),
      failIndicatorId: "lowStock",
      staleMinutes: 20,
    }).getSnapshot(query());
    expect(counts(result).lowStock).toBe("error");
    expect(counts(result).availableStock).toBe(10);
    expect(result.attention.lowStock[0].name).toBe("Pens");
    expect(result.generatedAt).toBe("2026-12-09T11:40:00.000Z");
    const empty = await createMockOfficeRepository({
      now: NOW,
      fixture: { items: [], requests: [], deliveries: [], transactions: [] },
    }).getSnapshot(query());
    expect(Object.values(counts(empty))).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(empty.recentRequests).toEqual([]);
  });

  test("date window affects recent panels only, includes both endpoints, and caps deterministically", async () => {
    const data = fixture();
    data.requests = Array.from({ length: 14 }, (_, i) => ({
      ...request(`REF-${String(i).padStart(2, "0")}`, "Submitted"),
      submittedAt: i === 0 ? "2026-12-02T12:00:00Z" : "2026-12-09T12:00:00Z",
    }));
    data.requests.push({
      ...request("TOO-OLD", "Submitted"),
      submittedAt: "2026-12-02T11:59:59Z",
    });
    const result = await createMockOfficeRepository({
      now: NOW,
      fixture: data,
    }).getSnapshot(query());
    expect(counts(result).pendingRequests).toBe(15);
    expect(result.recentRequests.map((r) => r.reference)).toEqual([
      "REF-01",
      "REF-02",
      "REF-03",
      "REF-04",
      "REF-05",
      "REF-06",
      "REF-07",
      "REF-08",
      "REF-09",
      "REF-10",
    ]);
    expect(result.attention.pending.map((r) => r.reference)).toEqual([
      "TOO-OLD",
      "REF-00",
      "REF-01",
      "REF-02",
      "REF-03",
    ]);
    const boundary = await createMockOfficeRepository({
      now: NOW,
      fixture: data,
    }).getSnapshot({ ...query(), to: "2026-12-02T12:00:00Z" });
    expect(boundary.recentRequests.map((r) => r.reference)).toEqual(["REF-00"]);
    expect(counts(boundary).pendingRequests).toBe(15);
  });

  test("resolves invalid office context and rejects invalid roles", async () => {
    const repo = createMockOfficeRepository({ now: NOW, fixture: fixture() });
    expect(
      (await repo.getSnapshot(query("zone", "branch-south-1"))).context.officeId,
    ).toBe("zone-north");
    await expect(
      repo.getSnapshot({ ...query(), role: "admin" as "zone" }),
    ).rejects.toThrow();
  });

  test("each call reads the current clock unless a fixed now is supplied", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(NOW);
      const repo = createMockOfficeRepository();
      const first = await repo.getSnapshot(query());
      vi.setSystemTime(new Date(NOW.getTime() + DAY_MS));
      expect((await repo.getSnapshot(query())).generatedAt).not.toBe(first.generatedAt);
    } finally {
      vi.useRealTimers();
    }
  });

  test("demo fixtures contain both zones and sibling branches with full lifecycle examples", () => {
    const data = createOfficeFixture(NOW);
    expect(new Set(data.items.map((r) => r.officeId)).size).toBe(6);
    const statuses = new Set(data.requests.map((r) => r.status));
    expect(statuses.has("Rejected")).toBe(true);
    expect(statuses.has("Partially Received")).toBe(true);
    expect(data.deliveries.some((r) => r.expectedDeliveryAt === null)).toBe(true);
    expect(data.deliveries.some((r) => r.status === "Received")).toBe(true);
  });
});
