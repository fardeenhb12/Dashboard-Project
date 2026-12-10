import { describe, expect, test } from "vitest";
import {
  assertRequestInvariants,
  assertStoreInvariants,
  deriveStatus,
  type OfficeStockBalance,
  type RequestLine,
  type RequestStatus,
  type StockRequest,
} from "./request";

const NOW = "2026-12-10T06:00:00.000Z";

function makeLine(overrides: Partial<RequestLine> = {}): RequestLine {
  return {
    id: "line-1",
    itemId: "item-paper",
    requestedQuantity: 10,
    approvedQuantity: 0,
    reservedQuantity: 0,
    dispatchedQuantity: 0,
    receivedQuantity: 0,
    damagedQuantity: 0,
    acceptedShortageQuantity: 0,
    decisionReason: null,
    ...overrides,
  };
}

function makeRequest(overrides: Partial<StockRequest> = {}): StockRequest {
  const lines = overrides.lines ?? [makeLine()];
  const base: Omit<StockRequest, "status"> = {
    id: "req-1",
    reference: "ST-REQ-2026-00001",
    kind: "branch",
    fromOfficeId: "branch-north-1",
    toOfficeId: "zone-north",
    createdBy: "user-bn1-req",
    createdAt: NOW,
    submittedAt: NOW,
    reviewStartedAt: null,
    decidedAt: null,
    decidedBy: null,
    dispatchPreparedAt: null,
    dispatchedAt: null,
    receivedAt: null,
    receiptFinalizedAt: null,
    completedAt: null,
    cancelledAt: null,
    justification: "Monthly stationery restock",
    linkedRequestId: null,
    openDiscrepancyCount: 0,
    lines,
    events: [],
    version: 1,
    ...overrides,
  };
  return {
    ...base,
    status: overrides.status ?? deriveStatus(base),
  };
}

describe("deriveStatus (§4.2 projection)", () => {
  test("derives all 13 BRD statuses in first-match-wins order", () => {
    const cases: Array<[string, Partial<StockRequest>, RequestStatus]> = [
      [
        "Cancelled overrides any earlier timestamps",
        {
          submittedAt: NOW,
          decidedAt: NOW,
          cancelledAt: NOW,
          lines: [makeLine({ approvedQuantity: 10 })],
        },
        "Cancelled",
      ],
      ["Draft when submittedAt is null", { reference: "", submittedAt: null }, "Draft"],
      [
        "Rejected when decided with zero approved",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          lines: [makeLine({ approvedQuantity: 0, decisionReason: "Out of budget" })],
        },
        "Rejected",
      ],
      ["Submitted when undecided and review not started", {}, "Submitted"],
      [
        "Under Review when undecided and review started",
        { reviewStartedAt: NOW },
        "Under Review",
      ],
      [
        "Approved when all requested units approved and reserved",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          lines: [makeLine({ approvedQuantity: 10, reservedQuantity: 10 })],
        },
        "Approved",
      ],
      [
        "Partially Approved when partial and fully reserved",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          lines: [
            makeLine({
              approvedQuantity: 6,
              reservedQuantity: 6,
              decisionReason: "Low stock",
            }),
          ],
        },
        "Partially Approved",
      ],
      [
        "Awaiting Stock when reserved is less than approved",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          lines: [makeLine({ approvedQuantity: 10, reservedQuantity: 4 })],
        },
        "Awaiting Stock",
      ],
      [
        "Ready for Dispatch when prepared and fully reserved",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          dispatchPreparedAt: NOW,
          lines: [makeLine({ approvedQuantity: 10, reservedQuantity: 10 })],
        },
        "Ready for Dispatch",
      ],
      [
        "Dispatched when dispatched and nothing received",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          lines: [
            makeLine({
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
            }),
          ],
        },
        "Dispatched",
      ],
      [
        "Partially Received when some but not all received",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          openDiscrepancyCount: 1,
          lines: [
            makeLine({
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 6,
            }),
          ],
        },
        "Partially Received",
      ],
      [
        "Received when all dispatched received with open discrepancy",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          receivedAt: NOW,
          openDiscrepancyCount: 1,
          lines: [
            makeLine({
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 10,
              damagedQuantity: 2,
            }),
          ],
        },
        "Received",
      ],
      [
        "Completed when finalized with accepted shortage",
        {
          decidedAt: NOW,
          decidedBy: "user-zn-app",
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          receiptFinalizedAt: NOW,
          completedAt: NOW,
          openDiscrepancyCount: 0,
          lines: [
            makeLine({
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 6,
              acceptedShortageQuantity: 4,
            }),
          ],
        },
        "Completed",
      ],
    ];

    const derivedStatuses = new Set<RequestStatus>();
    for (const [label, overrides, expected] of cases) {
      const req = makeRequest(overrides);
      expect(req.status, label).toBe(expected);
      expect(() => assertRequestInvariants(req)).not.toThrow();
      derivedStatuses.add(req.status);
    }
    expect(derivedStatuses.size).toBe(13);
  });

  test("matches §14.1 projection and receipt examples", () => {
    // 1. Receive 6, damaged 0, open shortage -> Partially Received
    expect(
      deriveStatus(
        makeRequest({
          decidedAt: NOW,
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          openDiscrepancyCount: 1,
          lines: [
            makeLine({
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 6,
            }),
          ],
        }),
      ),
    ).toBe("Partially Received");

    // 2. Accept total shortage with 0 received -> Dispatched then Completed
    expect(
      deriveStatus(
        makeRequest({
          decidedAt: NOW,
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          openDiscrepancyCount: 1,
          lines: [
            makeLine({
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 0,
            }),
          ],
        }),
      ),
    ).toBe("Dispatched");

    expect(
      deriveStatus(
        makeRequest({
          decidedAt: NOW,
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          receiptFinalizedAt: NOW,
          completedAt: NOW,
          openDiscrepancyCount: 0,
          lines: [
            makeLine({
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 0,
              acceptedShortageQuantity: 10,
            }),
          ],
        }),
      ),
    ).toBe("Completed");

    // 3. Two lines: A receives 6 + accepts 4; B receives 0 with open shortage -> Partially Received
    expect(
      deriveStatus(
        makeRequest({
          decidedAt: NOW,
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          openDiscrepancyCount: 1,
          lines: [
            makeLine({
              id: "line-a",
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 6,
              acceptedShortageQuantity: 4,
            }),
            makeLine({
              id: "line-b",
              itemId: "item-pens",
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 0,
            }),
          ],
        }),
      ),
    ).toBe("Partially Received");

    // 4. Receive 6 with damaged 1, accept shortage 4 while damage still open -> Partially Received
    expect(
      deriveStatus(
        makeRequest({
          decidedAt: NOW,
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          openDiscrepancyCount: 1,
          lines: [
            makeLine({
              approvedQuantity: 10,
              reservedQuantity: 10,
              dispatchedQuantity: 10,
              receivedQuantity: 6,
              damagedQuantity: 1,
              acceptedShortageQuantity: 4,
            }),
          ],
        }),
      ),
    ).toBe("Partially Received");
  });
});

describe("assertRequestInvariants & assertStoreInvariants", () => {
  test("rejects reserved > approved, damaged > received, or drifted status", () => {
    expect(() =>
      assertRequestInvariants(
        makeRequest({
          decidedAt: NOW,
          lines: [makeLine({ approvedQuantity: 5, reservedQuantity: 6 })],
        }),
      ),
    ).toThrow();

    expect(() =>
      assertRequestInvariants(
        makeRequest({
          decidedAt: NOW,
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          lines: [
            makeLine({
              approvedQuantity: 5,
              reservedQuantity: 5,
              dispatchedQuantity: 5,
              receivedQuantity: 3,
              damagedQuantity: 4,
            }),
          ],
        }),
      ),
    ).toThrow();

    expect(() =>
      assertRequestInvariants(
        makeRequest({
          status: "Completed",
        }),
      ),
    ).toThrow();

    expect(() =>
      assertRequestInvariants(
        makeRequest({
          decidedAt: NOW,
          dispatchPreparedAt: NOW,
          dispatchedAt: NOW,
          receiptFinalizedAt: NOW,
          completedAt: NOW,
          openDiscrepancyCount: 1,
          status: "Received",
          lines: [
            makeLine({
              approvedQuantity: 5,
              reservedQuantity: 5,
              dispatchedQuantity: 5,
              receivedQuantity: 5,
            }),
          ],
        }),
      ),
    ).toThrow();
  });

  test("rejects negative office stock or reserved mismatch against open reservations", () => {
    const openApproved = makeRequest({
      id: "req-open",
      decidedAt: NOW,
      lines: [
        makeLine({ itemId: "item-paper", approvedQuantity: 4, reservedQuantity: 4 }),
      ],
    });
    const dispatchedHistory = makeRequest({
      id: "req-sent",
      reference: "ST-REQ-2026-00002",
      decidedAt: NOW,
      dispatchPreparedAt: NOW,
      dispatchedAt: NOW,
      lines: [
        makeLine({
          itemId: "item-paper",
          approvedQuantity: 6,
          reservedQuantity: 6,
          dispatchedQuantity: 6,
        }),
      ],
    });

    const validBalances: OfficeStockBalance[] = [
      {
        officeId: "zone-north",
        itemId: "item-paper",
        available: 20,
        reserved: 4,
        dispatched: 6,
        damaged: 0,
      },
    ];

    expect(() =>
      assertStoreInvariants([openApproved, dispatchedHistory], validBalances),
    ).not.toThrow();

    expect(() =>
      assertStoreInvariants(
        [openApproved, dispatchedHistory],
        [{ ...validBalances[0], reserved: 10 }],
      ),
    ).toThrow();

    expect(() =>
      assertStoreInvariants([openApproved], [{ ...validBalances[0], available: -1 }]),
    ).toThrow();
  });
});
