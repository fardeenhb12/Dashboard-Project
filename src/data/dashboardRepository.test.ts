import { describe, expect, test, vi } from "vitest";
import type {
  DashboardQuery,
  IndicatorId,
  IndicatorResult,
  IndicatorValue,
} from "../domain/dashboard";
import {
  createMockDashboardRepository,
  defaultDashboardQuery,
} from "./dashboardRepository";
import { DAY_MS, MINUTE_MS } from "./time";

const NOW = new Date("2026-12-07T12:00:00.000Z");

const SPEC_ORDER: IndicatorId[] = [
  "totalItems",
  "availableStock",
  "lowStock",
  "pendingRequests",
  "approvedRequests",
  "dispatchedRequests",
  "outstandingDeliveries",
];

function query(overrides: Partial<DashboardQuery> = {}): DashboardQuery {
  return { ...defaultDashboardQuery(NOW), ...overrides };
}

function daysAgo(days: number): string {
  return new Date(NOW.getTime() - days * DAY_MS).toISOString();
}

function repo(options: Parameters<typeof createMockDashboardRepository>[0] = {}) {
  return createMockDashboardRepository({ now: NOW, ...options });
}

// Narrowing helper: "error" in result must give access to `error` and nothing
// else, so a failed card cannot be read as a value.
function asValue(result: IndicatorResult): IndicatorValue {
  if ("error" in result) {
    throw new Error(`expected a value for ${result.id}, got: ${result.error}`);
  }
  return result;
}

function indicator(snapshot: { indicators: IndicatorResult[] }, id: IndicatorId) {
  const found = snapshot.indicators.find((result) => result.id === id);
  if (!found) throw new Error(`no indicator ${id}`);
  return found;
}

describe("mock dashboard repository", () => {
  test("returns one indicator per id, in spec order, with the fixture values", async () => {
    const snapshot = await repo().getSnapshot(query());

    expect(snapshot.indicators.map((result) => result.id)).toEqual(SPEC_ORDER);

    const values = Object.fromEntries(
      snapshot.indicators.map((result) => [result.id, asValue(result).value]),
    );
    expect(values).toEqual({
      totalItems: 8,
      availableStock: 98,
      lowStock: 6,
      pendingRequests: 7,
      approvedRequests: 2,
      dispatchedRequests: 2,
      outstandingDeliveries: 1,
    });

    expect(asValue(indicator(snapshot, "lowStock")).status).toBe("critical");
    expect(asValue(indicator(snapshot, "pendingRequests")).status).toBe("warning");
    expect(asValue(indicator(snapshot, "outstandingDeliveries")).status).toBe("warning");
    expect(asValue(indicator(snapshot, "totalItems")).status).toBe("ok");
    expect(asValue(indicator(snapshot, "approvedRequests")).status).toBe("ok");
  });

  test("groups requests into a five-stage pipeline in order", async () => {
    const snapshot = await repo().getSnapshot(query());

    expect(snapshot.pipeline.map((stage) => stage.status)).toEqual([
      "Submitted",
      "Under Review",
      "Approved",
      "Partially Approved",
      "Dispatched",
    ]);
    expect(snapshot.pipeline.reduce((sum, stage) => sum + stage.count, 0)).toBe(10);
    expect(snapshot.pipeline.map((stage) => stage.count)).toEqual([4, 3, 1, 1, 1]);
    for (const stage of snapshot.pipeline) {
      expect(Number.isInteger(stage.count)).toBe(true);
      expect(stage.count).toBeGreaterThanOrEqual(0);
    }
  });

  test("echoes generatedAt and the requested date range", async () => {
    const from = daysAgo(30);
    const snapshot = await repo().getSnapshot(
      query({ rangeDays: 30, from, to: NOW.toISOString() }),
    );

    expect(snapshot.generatedAt).toBe(NOW.toISOString());
    expect(snapshot.dateRange).toEqual({ from, to: NOW.toISOString(), days: 30 });
    expect(snapshot.zoneFilter).toBe("all");
  });

  test("reports no delta on any card in M1", async () => {
    const snapshot = await repo().getSnapshot(query());

    for (const result of snapshot.indicators) {
      expect(asValue(result).delta).toBeUndefined();
    }
  });

  test("zone filter scopes the request and transfer cards but never the stock cards", async () => {
    const all = await repo().getSnapshot(query());
    const north = await repo().getSnapshot(query({ zone: "zone-north" }));
    const south = await repo().getSnapshot(query({ zone: "zone-south" }));

    const card = (snapshot: { indicators: IndicatorResult[] }, id: IndicatorId) =>
      asValue(indicator(snapshot, id)).value;

    for (const id of ["totalItems", "availableStock", "lowStock"] as IndicatorId[]) {
      expect(card(north, id)).toBe(card(all, id));
      expect(card(south, id)).toBe(card(all, id));
    }

    expect(card(north, "pendingRequests")).toBe(4);
    expect(card(south, "pendingRequests")).toBe(3);
    expect(card(north, "approvedRequests")).toBe(1);
    expect(card(south, "approvedRequests")).toBe(1);
    expect(card(north, "dispatchedRequests")).toBe(1);
    expect(card(south, "dispatchedRequests")).toBe(1);
    expect(card(north, "outstandingDeliveries")).toBe(1);
    expect(card(south, "outstandingDeliveries")).toBe(0);
    expect(north.zoneFilter).toBe("zone-north");
  });

  test("unassigned zone empties the zone-scoped cards and leaves stock intact", async () => {
    const all = await repo().getSnapshot(query());
    const unassigned = await repo().getSnapshot(query({ zone: "unassigned" }));

    expect(asValue(indicator(unassigned, "pendingRequests")).value).toBe(0);
    expect(asValue(indicator(unassigned, "approvedRequests")).value).toBe(0);
    expect(asValue(indicator(unassigned, "dispatchedRequests")).value).toBe(0);
    expect(asValue(indicator(unassigned, "outstandingDeliveries")).value).toBe(0);
    expect(asValue(indicator(unassigned, "availableStock")).value).toBe(
      asValue(indicator(all, "availableStock")).value,
    );
    expect(unassigned.attention.pending).toEqual([]);
  });

  test("date range scopes the transactions panel only", async () => {
    const week = await repo().getSnapshot(query());
    const day = await repo().getSnapshot(
      query({ rangeDays: 1, from: daysAgo(1), to: NOW.toISOString() }),
    );

    expect(week.recentTransactions).toHaveLength(10);
    expect(day.recentTransactions.map((row) => row.id)).toEqual([
      "tx-01",
      "tx-02",
      "tx-03",
      "tx-04",
      "tx-05",
      "tx-06",
      "tx-07",
    ]);
    expect(day.indicators).toEqual(week.indicators);
    expect(day.attention).toEqual(week.attention);
  });

  test("caps the transactions panel at ten rows, newest first", async () => {
    const snapshot = await repo().getSnapshot(query());

    expect(snapshot.recentTransactions.map((row) => row.id)).toEqual([
      "tx-01",
      "tx-02",
      "tx-03",
      "tx-04",
      "tx-05",
      "tx-06",
      "tx-07",
      "tx-08",
      "tx-09",
      "tx-10",
    ]);

    const times = snapshot.recentTransactions.map((row) => Date.parse(row.occurredAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  test("zone filter scopes transactions and central entries use a null zone", async () => {
    const north = await repo().getSnapshot(query({ zone: "zone-north" }));
    const unassigned = await repo().getSnapshot(query({ zone: "unassigned" }));

    expect(north.recentTransactions.map((row) => row.id)).toEqual([
      "tx-01",
      "tx-04",
      "tx-06",
      "tx-07",
      "tx-09",
      "tx-11",
      "tx-13",
    ]);
    expect(north.recentTransactions.every((row) => row.zoneId === "zone-north")).toBe(
      true,
    );

    expect(unassigned.recentTransactions.map((row) => row.id)).toEqual(["tx-03"]);
    expect(unassigned.recentTransactions[0]?.zoneId).toBeNull();
    expect(unassigned.recentTransactions[0]?.zoneName).toBeNull();
  });

  test("sorts the attention rail by spec buckets and keeps five per group", async () => {
    const snapshot = await repo().getSnapshot(query());

    expect(snapshot.attention.lowStock.map((item) => item.name)).toEqual([
      "Stapler",
      "A4 Paper",
      "Whiteboard Markers",
      "Glue Stick",
      "Binder Clips",
    ]);
    expect(snapshot.attention.pending.map((request) => request.reference)).toEqual([
      "REQ-1001",
      "REQ-1007",
      "REQ-1010",
      "REQ-1002",
      "REQ-1008",
    ]);
  });

  test("zone scopes the pending rail group but not the low-stock group", async () => {
    const all = await repo().getSnapshot(query());
    const north = await repo().getSnapshot(query({ zone: "zone-north" }));

    expect(north.attention.lowStock).toEqual(all.attention.lowStock);
    expect(north.attention.pending.map((request) => request.reference)).toEqual([
      "REQ-1001",
      "REQ-1007",
      "REQ-1002",
      "REQ-1009",
    ]);
    expect(
      north.attention.pending.every((request) => request.zoneId === "zone-north"),
    ).toBe(true);
  });

  test("ranks pending requests by bucket then oldest first", async () => {
    const snapshot = await repo().getSnapshot(query({ zone: "zone-south" }));

    const ages = snapshot.attention.pending.map((request) =>
      Math.floor((NOW.getTime() - Date.parse(request.submittedAt)) / DAY_MS),
    );
    // 8 days is critical, 4 days is warning, 1 day is notice.
    expect(ages).toEqual([8, 4, 1]);
  });

  test("one failing source becomes an IndicatorError without failing the snapshot", async () => {
    const snapshot = await repo({ failIndicatorId: "lowStock" }).getSnapshot(query());

    expect(snapshot.indicators).toHaveLength(SPEC_ORDER.length);
    expect(snapshot.indicators.map((result) => result.id)).toEqual(SPEC_ORDER);

    const failed = indicator(snapshot, "lowStock");
    expect("error" in failed).toBe(true);
    if ("error" in failed) {
      expect(failed.error).toBe("Mock failure for lowStock");
      expect(failed).not.toHaveProperty("value");
    }

    const errors = snapshot.indicators.filter((result) => "error" in result);
    expect(errors).toHaveLength(1);
    expect(asValue(indicator(snapshot, "pendingRequests")).value).toBe(7);
    expect(snapshot.recentTransactions).toHaveLength(10);
    expect(snapshot.attention.lowStock.length).toBeGreaterThan(0);
  });

  test("backdates generatedAt so the screen can show the stale state", async () => {
    const fresh = await repo().getSnapshot(query());
    expect(fresh.generatedAt).toBe(NOW.toISOString());

    const stale = await repo({ staleMinutes: 20 }).getSnapshot(query());
    const ageMinutes = Math.floor(
      (NOW.getTime() - Date.parse(stale.generatedAt)) / MINUTE_MS,
    );
    expect(ageMinutes).toBe(20);
    expect(ageMinutes).toBeGreaterThan(15);
  });

  test("stamps each call with the time it was made", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-07T12:00:00.000Z"));
      const repository = createMockDashboardRepository();

      const first = await repository.getSnapshot(query());
      vi.setSystemTime(new Date("2026-12-07T12:05:00.000Z"));
      const second = await repository.getSnapshot(query());

      expect(second.generatedAt).not.toBe(first.generatedAt);
      expect(
        Date.parse(second.generatedAt) - Date.parse(first.generatedAt),
      ).toBe(5 * MINUTE_MS);
    } finally {
      vi.useRealTimers();
    }
  });

  test("an empty catalog zeroes the stock cards and their rail group", async () => {
    const snapshot = await repo({ scenario: "emptyCatalog" }).getSnapshot(query());

    expect(asValue(indicator(snapshot, "totalItems")).value).toBe(0);
    expect(asValue(indicator(snapshot, "availableStock")).value).toBe(0);
    expect(asValue(indicator(snapshot, "lowStock")).value).toBe(0);
    expect(asValue(indicator(snapshot, "lowStock")).status).toBe("ok");
    expect(snapshot.attention.lowStock).toEqual([]);
    expect(asValue(indicator(snapshot, "pendingRequests")).value).toBe(7);
  });
});
