// Contracts and status derivation for the request workflow,
// from docs/specs/request-workflow.md §4 and §11.

import type { StockLedgerEntry } from "./ledger";
import type { PurchaseRecord } from "./purchase";
import type { StockCountSession } from "./stockCount";

export type RequestKind = "branch" | "replenishment";

export type RequestStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "Approved"
  | "Partially Approved"
  | "Rejected"
  | "Awaiting Stock"
  | "Ready for Dispatch"
  | "Dispatched"
  | "Partially Received"
  | "Received"
  | "Completed"
  | "Cancelled";

export type RequestEventAction =
  | "created"
  | "edited"
  | "discarded"
  | "submitted"
  | "review_started"
  | "decided"
  | "amended"
  | "reservation_changed"
  | "dispatch_prepared"
  | "dispatch_preparation_cancelled"
  | "dispatch_confirmed"
  | "receipt_confirmed"
  | "discrepancy_recorded"
  | "discrepancy_resolved"
  | "cancelled"
  | "completed";

export type RequestLineField =
  | "requestedQuantity"
  | "approvedQuantity"
  | "reservedQuantity"
  | "dispatchedQuantity"
  | "receivedQuantity"
  | "damagedQuantity"
  | "acceptedShortageQuantity";

export interface RequestLine {
  id: string;
  itemId: string;
  requestedQuantity: number;
  approvedQuantity: number;
  reservedQuantity: number;
  dispatchedQuantity: number;
  receivedQuantity: number;
  damagedQuantity: number;
  acceptedShortageQuantity: number;
  decisionReason: string | null;
}

export interface RequestEventChange {
  lineId: string;
  field: RequestLineField;
  from: number;
  to: number;
}

export interface RequestEvent {
  id: string;
  action: RequestEventAction;
  actorId: string;
  officeId: string;
  at: string;
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus | null;
  reason: string | null;
  disposition?: "acceptShortage" | "stockAdjustment";
  adjustmentLedgerEntryId?: string | null;
  receiptFinalizedAt?: string;
  changes: RequestEventChange[];
}

export interface StockRequest {
  id: string;
  reference: string;
  kind: RequestKind;
  status: RequestStatus;
  fromOfficeId: string;
  toOfficeId: string;
  createdBy: string;
  createdAt: string;
  submittedAt: string | null;
  reviewStartedAt: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  dispatchPreparedAt: string | null;
  dispatchedAt: string | null;
  receivedAt: string | null;
  receiptFinalizedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  justification: string;
  linkedRequestId: string | null;
  openDiscrepancyCount: number;
  lines: RequestLine[];
  events: RequestEvent[];
  version: number;
}

export type RequestFacts = Omit<StockRequest, "status">;

export interface OfficeStockBalance {
  officeId: string;
  itemId: string;
  available: number;
  reserved: number;
  dispatched: number;
  damaged: number;
}

export interface AppliedOperation {
  operationId: string;
  requestId: string;
  fingerprint: string;
}

export interface RequestStoreSnapshot {
  requests: StockRequest[];
  balances: OfficeStockBalance[];
  nextReferenceSeq: number;
  ledger: StockLedgerEntry[];
  operations: AppliedOperation[];
  purchases: PurchaseRecord[];
  stockCounts: StockCountSession[];
}

export type CommandError =
  | "forbidden_role"
  | "self_approval"
  | "not_found"
  | "invalid_status"
  | "quantity_out_of_range"
  | "reason_required"
  | "reference_required"
  | "date_invalid"
  | "count_empty"
  | "approval_exceeds_request"
  | "receipt_exceeds_dispatch"
  | "insufficient_stock"
  | "stale_version";

export type CommandResult<T> = { ok: true; data: T } | { ok: false; code: CommandError };

export interface DraftLineInput {
  itemId: string;
  requestedQuantity: number;
}

export interface DecisionLineInput {
  lineId: string;
  approvedQuantity: number;
  reason?: string;
}

export interface AmendmentLineInput {
  lineId: string;
  approvedQuantity: number;
  reason: string;
}

export interface ReceiptLineInput {
  lineId: string;
  receivedQuantity: number;
  damagedQuantity: number;
  note?: string;
}

export type Command =
  | {
      type: "createDraft";
      kind: RequestKind;
      lines: DraftLineInput[];
      justification: string;
      linkedRequestId?: string | null;
    }
  | { type: "updateDraft"; lines: DraftLineInput[]; justification: string }
  | { type: "discardDraft" }
  | { type: "submit" }
  | { type: "startReview" }
  | { type: "decide"; lines: DecisionLineInput[]; comment?: string }
  | { type: "amend"; lines: AmendmentLineInput[] }
  | { type: "reserveAvailable" }
  | { type: "prepareDispatch"; dispatchDate: string }
  | { type: "cancelPreparation" }
  | { type: "confirmDispatch" }
  | { type: "confirmReceipt"; operationId: string; lines: ReceiptLineInput[] }
  | {
      type: "resolveDiscrepancy";
      operationId: string;
      lineId: string;
      resolution: "acceptShortage";
      reason: string;
    }
  | {
      type: "resolveDiscrepancy";
      operationId: string;
      lineId: string;
      resolution: "stockAdjustment";
      adjustment: { availableDelta: number; damagedDelta: number };
      reason: string;
    }
  | { type: "cancel"; reason: string };

export function nextRequestReference(year: number, sequence: number): string {
  return `ST-REQ-${year}-${String(sequence).padStart(5, "0")}`;
}

export function deriveStatus(facts: RequestFacts): RequestStatus {
  if (facts.cancelledAt !== null) return "Cancelled";
  if (facts.submittedAt === null) return "Draft";

  const totalRequested = facts.lines.reduce(
    (sum, line) => sum + line.requestedQuantity,
    0,
  );
  const totalApproved = facts.lines.reduce((sum, line) => sum + line.approvedQuantity, 0);

  if (facts.decidedAt !== null && totalApproved === 0) return "Rejected";
  if (facts.decidedAt === null) {
    return facts.reviewStartedAt === null ? "Submitted" : "Under Review";
  }

  if (facts.dispatchedAt !== null) {
    const totalDispatched = facts.lines.reduce(
      (sum, line) => sum + line.dispatchedQuantity,
      0,
    );
    const totalReceived = facts.lines.reduce(
      (sum, line) => sum + line.receivedQuantity,
      0,
    );
    const allAccountedFor =
      facts.lines.length > 0 &&
      facts.lines.every(
        (line) =>
          line.receivedQuantity + line.acceptedShortageQuantity ===
          line.dispatchedQuantity,
      );

    if (
      facts.receiptFinalizedAt !== null &&
      allAccountedFor &&
      facts.openDiscrepancyCount === 0
    ) {
      return "Completed";
    }
    if (totalReceived === 0 && facts.receiptFinalizedAt === null) {
      return "Dispatched";
    }
    if (totalReceived < totalDispatched && facts.receiptFinalizedAt === null) {
      return "Partially Received";
    }
    if (totalReceived === totalDispatched && facts.openDiscrepancyCount > 0) {
      return "Received";
    }
    return "Completed";
  }

  const totalReserved = facts.lines.reduce((sum, line) => sum + line.reservedQuantity, 0);

  if (facts.dispatchPreparedAt !== null && totalReserved === totalApproved) {
    return "Ready for Dispatch";
  }
  if (totalReserved < totalApproved) return "Awaiting Stock";
  if (totalApproved === totalRequested) return "Approved";
  return "Partially Approved";
}

function assertNonNegativeInt(value: number, label: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(
      `Invariant failed: ${label} must be a non-negative integer (${value})`,
    );
  }
}

export function assertRequestInvariants(request: StockRequest): void {
  if (request.lines.length === 0) {
    throw new Error(
      `Invariant failed: request ${request.id} must have at least one line`,
    );
  }
  assertNonNegativeInt(
    request.openDiscrepancyCount,
    `${request.id}.openDiscrepancyCount`,
  );

  for (const line of request.lines) {
    assertNonNegativeInt(line.requestedQuantity, `${request.id}.${line.id}.requested`);
    assertNonNegativeInt(line.approvedQuantity, `${request.id}.${line.id}.approved`);
    assertNonNegativeInt(line.reservedQuantity, `${request.id}.${line.id}.reserved`);
    assertNonNegativeInt(line.dispatchedQuantity, `${request.id}.${line.id}.dispatched`);
    assertNonNegativeInt(line.receivedQuantity, `${request.id}.${line.id}.received`);
    assertNonNegativeInt(line.damagedQuantity, `${request.id}.${line.id}.damaged`);
    assertNonNegativeInt(
      line.acceptedShortageQuantity,
      `${request.id}.${line.id}.acceptedShortage`,
    );

    if (line.requestedQuantity < 1) {
      throw new Error(`Invariant failed: ${request.id}.${line.id} requested < 1`);
    }
    if (
      line.reservedQuantity > line.approvedQuantity ||
      line.approvedQuantity > line.requestedQuantity
    ) {
      throw new Error(
        `Invariant failed: ${request.id}.${line.id} violates 0 <= reserved <= approved <= requested`,
      );
    }
    if (
      line.receivedQuantity > line.dispatchedQuantity ||
      line.dispatchedQuantity > line.reservedQuantity
    ) {
      throw new Error(
        `Invariant failed: ${request.id}.${line.id} violates 0 <= received <= dispatched <= reserved`,
      );
    }
    if (line.damagedQuantity > line.receivedQuantity) {
      throw new Error(`Invariant failed: ${request.id}.${line.id} damaged > received`);
    }
    if (line.acceptedShortageQuantity > line.dispatchedQuantity - line.receivedQuantity) {
      throw new Error(
        `Invariant failed: ${request.id}.${line.id} acceptedShortage > dispatched - received`,
      );
    }
  }

  if (request.receiptFinalizedAt !== null) {
    if (request.dispatchedAt === null) {
      throw new Error(`Invariant failed: ${request.id} finalized without dispatchedAt`);
    }
    if (request.completedAt === null) {
      throw new Error(`Invariant failed: ${request.id} finalized without completedAt`);
    }
    if (request.openDiscrepancyCount !== 0) {
      throw new Error(
        `Invariant failed: ${request.id} finalized with open discrepancies`,
      );
    }
    for (const line of request.lines) {
      if (
        line.receivedQuantity + line.acceptedShortageQuantity !==
        line.dispatchedQuantity
      ) {
        throw new Error(
          `Invariant failed: ${request.id}.${line.id} finalized with unaccounted units`,
        );
      }
    }
  }

  const derived = deriveStatus(request);
  if (request.status !== derived) {
    throw new Error(
      `Invariant failed: ${request.id} status ${request.status} !== derived ${derived}`,
    );
  }
}

export function assertStoreInvariants(
  requests: StockRequest[],
  balances: OfficeStockBalance[],
): void {
  const openReservations = new Map<string, number>();

  for (const request of requests) {
    assertRequestInvariants(request);
    if (request.cancelledAt === null && request.dispatchedAt === null) {
      for (const line of request.lines) {
        if (line.reservedQuantity > 0) {
          const key = `${request.toOfficeId}:${line.itemId}`;
          openReservations.set(
            key,
            (openReservations.get(key) ?? 0) + line.reservedQuantity,
          );
        }
      }
    }
  }

  const seenKeys = new Set<string>();
  for (const balance of balances) {
    assertNonNegativeInt(
      balance.available,
      `${balance.officeId}.${balance.itemId}.available`,
    );
    assertNonNegativeInt(
      balance.reserved,
      `${balance.officeId}.${balance.itemId}.reserved`,
    );
    assertNonNegativeInt(
      balance.dispatched,
      `${balance.officeId}.${balance.itemId}.dispatched`,
    );
    assertNonNegativeInt(
      balance.damaged,
      `${balance.officeId}.${balance.itemId}.damaged`,
    );

    const key = `${balance.officeId}:${balance.itemId}`;
    seenKeys.add(key);
    const expectedReserved = openReservations.get(key) ?? 0;
    if (balance.reserved !== expectedReserved) {
      throw new Error(
        `Invariant failed: ${key} reserved (${balance.reserved}) !== open reservations (${expectedReserved})`,
      );
    }
  }

  for (const [key, reserved] of openReservations.entries()) {
    if (reserved > 0 && !seenKeys.has(key)) {
      throw new Error(
        `Invariant failed: open reservation ${reserved} on ${key} has no office balance record`,
      );
    }
  }
}
