import { describe, expect, test } from "vitest";
import type { StockLedgerEntry } from "./ledger";
import type { OfficeStockBalance, StockRequest } from "./request";
import {
  adjustmentReport,
  auditReport,
  consumptionForecast,
  consumptionReport,
  distributionReport,
  inventoryReport,
  itemStockReport,
  kpis,
  lowStockReport,
  requestReport,
  type ReportItem,
} from "./reports";

const NOW = new Date("2026-12-10T00:00:00.000Z");

const ITEMS: ReportItem[] = [
  { id: "item-paper", name: "A4 Paper", category: "Paper and notebooks", reorderLevel: 10 },
  { id: "item-tape", name: "Tape", category: "Office consumables", reorderLevel: 5 },
];

const BALANCES: OfficeStockBalance[] = [
  { officeId: "admin", itemId: "item-paper", available: 120, reserved: 0, dispatched: 0, damaged: 0 },
  { officeId: "zone-south", itemId: "item-paper", available: 6, reserved: 0, dispatched: 0, damaged: 0 },
  { officeId: "zone-south", itemId: "item-tape", available: 9, reserved: 2, dispatched: 3, damaged: 1 },
];

function request(overrides: Partial<StockRequest> = {}): StockRequest {
  return {
    id: "r1",
    reference: "ST-REQ-2026-00001",
    kind: "branch",
    status: "Completed",
    fromOfficeId: "branch-south-1",
    toOfficeId: "zone-south",
    createdBy: "actor-1",
    createdAt: "2026-12-01T00:00:00.000Z",
    submittedAt: "2026-12-01T00:00:00.000Z",
    reviewStartedAt: null,
    decidedAt: "2026-12-03T00:00:00.000Z",
    decidedBy: "actor-2",
    dispatchPreparedAt: null,
    dispatchedAt: "2026-12-05T00:00:00.000Z",
    receivedAt: "2026-12-06T00:00:00.000Z",
    receiptFinalizedAt: "2026-12-06T00:00:00.000Z",
    completedAt: "2026-12-06T00:00:00.000Z",
    cancelledAt: null,
    justification: "x",
    linkedRequestId: null,
    openDiscrepancyCount: 0,
    lines: [
      {
        id: "l1",
        itemId: "item-paper",
        requestedQuantity: 10,
        approvedQuantity: 10,
        reservedQuantity: 10,
        dispatchedQuantity: 10,
        receivedQuantity: 10,
        damagedQuantity: 0,
        acceptedShortageQuantity: 0,
        decisionReason: null,
      },
    ],
    events: [
      {
        id: "e1",
        action: "submitted",
        actorId: "actor-1",
        officeId: "branch-south-1",
        at: "2026-12-01T00:00:00.000Z",
        fromStatus: "Draft",
        toStatus: "Submitted",
        reason: null,
        changes: [],
      },
      {
        id: "e2",
        action: "decided",
        actorId: "actor-2",
        officeId: "zone-south",
        at: "2026-12-03T00:00:00.000Z",
        fromStatus: "Under Review",
        toStatus: "Approved",
        reason: "ok",
        changes: [],
      },
    ],
    version: 1,
    ...overrides,
  };
}

function consumed(quantity: number, month: string, overrides: Partial<StockRequest> = {}): StockRequest {
  const base = request(overrides);
  return {
    ...base,
    dispatchedAt: `${month}-05T00:00:00.000Z`,
    lines: base.lines.map((line) => ({ ...line, receivedQuantity: quantity })),
  };
}

describe("inventory reports", () => {
  test("rows carry the low flag and filter by category and office", () => {
    const all = inventoryReport(BALANCES, ITEMS);
    expect(all).toHaveLength(3);
    expect(all.find((row) => row.officeId === "zone-south" && row.itemId === "item-paper")?.low).toBe(true);

    expect(inventoryReport(BALANCES, ITEMS, { category: "Office consumables" })).toHaveLength(1);
    expect(inventoryReport(BALANCES, ITEMS, { officeId: "admin" })).toHaveLength(1);
  });

  test("item stock aggregates across offices", () => {
    const rows = itemStockReport(BALANCES, ITEMS);
    expect(rows).toEqual([
      expect.objectContaining({
        itemId: "item-paper",
        totalAvailable: 126,
        byOffice: { admin: 120, "zone-south": 6 },
      }),
      expect.objectContaining({ itemId: "item-tape", totalAvailable: 9 }),
    ]);
  });

  test("low stock keeps only rows at or below the reorder level", () => {
    const rows = lowStockReport(BALANCES, ITEMS);
    expect(rows.map((row) => row.itemId)).toEqual(["item-paper"]);
  });
});

describe("request reports", () => {
  test("computes cycle times and overdue", () => {
    const rows = requestReport([request()], NOW);
    expect(rows[0].processingDays).toBe(2);
    expect(rows[0].fulfilmentDays).toBe(4);
    expect(rows[0].overdue).toBe(false);

    const pendingRequest = request({
      id: "r2",
      status: "Submitted",
      decidedAt: null,
      dispatchedAt: null,
      completedAt: null,
      receiptFinalizedAt: null,
      receivedAt: null,
    });
    expect(requestReport([pendingRequest], NOW)[0].overdue).toBe(true);
  });

  test("filters by status, kind, item, and date range", () => {
    const items = [request(), request({ id: "r2", kind: "replenishment", status: "Submitted" })];
    expect(requestReport(items, NOW, { status: "Submitted" })).toHaveLength(1);
    expect(requestReport(items, NOW, { kind: "branch" })).toHaveLength(1);
    expect(requestReport(items, NOW, { itemId: "item-tape" })).toHaveLength(0);
    expect(requestReport(items, NOW, { from: "2026-12-02", to: "2026-12-31" })).toHaveLength(0);
  });

  test("distribution and consumption read dispatched requests", () => {
    expect(distributionReport([request()], {})).toEqual([
      expect.objectContaining({ fromOfficeId: "branch-south-1", sent: 10, received: 10 }),
    ]);
    expect(consumptionReport([request()], {})).toEqual([
      { month: "2026-12", officeId: "branch-south-1", itemId: "item-paper", quantity: 10 },
    ]);
  });

  test("consumption forecast averages the window and names the next month", () => {
    const requests = [
      consumed(6, "2026-10"),
      consumed(12, "2026-11"),
      consumed(3, "2026-12"),
    ];
    expect(consumptionForecast(requests, {})).toEqual([
      {
        officeId: "branch-south-1",
        itemId: "item-paper",
        months: [
          { month: "2026-10", quantity: 6 },
          { month: "2026-11", quantity: 12 },
          { month: "2026-12", quantity: 3 },
        ],
        average: 7,
        nextMonth: "2027-01",
        forecast: 7,
      },
    ]);
  });

  test("the forecast keeps only the most recent months", () => {
    const requests = [consumed(100, "2026-09"), consumed(6, "2026-10"), consumed(12, "2026-11")];

    expect(consumptionForecast(requests, {}, 2)[0]).toMatchObject({
      months: [
        { month: "2026-10", quantity: 6 },
        { month: "2026-11", quantity: 12 },
      ],
      average: 9,
      nextMonth: "2026-12",
      forecast: 9,
    });
  });

  test("no consumption means no forecast", () => {
    expect(consumptionForecast([request({ dispatchedAt: null })], {})).toEqual([]);
  });
});

describe("audit and adjustments", () => {
  const ledger: StockLedgerEntry[] = [
    {
      id: "led-1",
      officeId: "zone-south",
      itemId: "item-paper",
      requestId: "r1",
      lineId: "l1",
      kind: "reserve",
      quantity: 10,
      actorId: "actor-2",
      at: "2026-12-03T00:00:00.000Z",
      reason: null,
    },
    {
      id: "led-2",
      officeId: "zone-south",
      itemId: "item-paper",
      requestId: "r1",
      lineId: "l1",
      kind: "adjustment",
      quantity: 1,
      actorId: "actor-2",
      at: "2026-12-04T00:00:00.000Z",
      reason: "Damaged units scrapped",
    },
  ];

  test("adjustment report keeps release and adjustment rows only", () => {
    expect(adjustmentReport(ledger, {})).toHaveLength(1);
    expect(adjustmentReport(ledger, {})[0].entry.reason).toBe("Damaged units scrapped");
  });

  test("audit report flattens events and filters by actor", () => {
    const rows = auditReport([request()], {});
    expect(rows).toHaveLength(2);
    expect(rows[0].event.id).toBe("e2");
    expect(auditReport([request()], {}, "actor-1")).toHaveLength(1);
  });
});

describe("kpis", () => {
  test("uses the 7-day rules and stored timestamps", () => {
    const late = request({
      id: "r3",
      reference: "ST-REQ-2026-00003",
      submittedAt: "2026-11-20T00:00:00.000Z",
      dispatchedAt: "2026-12-01T00:00:00.000Z",
      decidedAt: "2026-11-22T00:00:00.000Z",
      status: "Dispatched",
      completedAt: null,
      receiptFinalizedAt: null,
      receivedAt: null,
      lines: [
        {
          id: "l3",
          itemId: "item-paper",
          requestedQuantity: 5,
          approvedQuantity: 5,
          reservedQuantity: 5,
          dispatchedQuantity: 5,
          receivedQuantity: 0,
          damagedQuantity: 0,
          acceptedShortageQuantity: 0,
          decisionReason: null,
        },
      ],
    });
    const pending = request({
      id: "r2",
      status: "Submitted",
      decidedAt: null,
      dispatchedAt: null,
      completedAt: null,
      receiptFinalizedAt: null,
      receivedAt: null,
    });

    const summary = kpis([request(), late, pending], [
      { id: "a", officeId: "x", itemId: "i", requestId: "r1", lineId: "l1", kind: "adjustment", quantity: 1, actorId: "a", at: "2026-12-04T00:00:00.000Z", reason: "r" },
      { id: "b", officeId: "x", itemId: "i", requestId: "r1", lineId: "l1", kind: "reserve", quantity: 1, actorId: "a", at: "2026-12-04T00:00:00.000Z", reason: null },
    ], NOW);

    expect(summary.averageProcessingDays).toBe(2);
    expect(summary.averageFulfilmentDays).toBe(7.5);
    expect(summary.onTimePct).toBe(50);
    expect(summary.fulfilledInFullPct).toBe(100);
    expect(summary.pendingCount).toBe(1);
    expect(summary.overdueCount).toBe(1);
    expect(summary.adjustmentRate).toBe(50);
  });
});
