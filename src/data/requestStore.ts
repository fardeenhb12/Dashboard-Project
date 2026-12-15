import {
  authorize,
  isVisible,
  type AccessDecision,
  type Actor,
  type RequestAction,
} from "../domain/access";
import {
  assertStoreInvariants,
  deriveStatus,
  nextRequestReference,
  type AmendmentLineInput,
  type CommandResult,
  type DecisionLineInput,
  type DraftLineInput,
  type ReceiptLineInput,
  type OfficeStockBalance,
  type RequestEvent,
  type RequestEventChange,
  type RequestFacts,
  type RequestKind,
  type RequestStoreSnapshot,
  type RequestStatus,
  type StockRequest,
} from "../domain/request";
import type { StockLedgerEntry } from "../domain/ledger";
import type { PurchaseInput, PurchaseRecord } from "../domain/purchase";
import type {
  StockCountInput,
  StockCountLine,
  StockCountSession,
} from "../domain/stockCount";
import { createCatalogStore } from "./catalogStore";
import { OFFICES } from "./offices";
import { createRequestFixture } from "./requestFixture";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface RequestStoreOptions {
  now?: () => Date;
  storage?: StorageLike | null;
  storageKey?: string;
}

export interface CreateDraftInput {
  kind: RequestKind;
  lines: DraftLineInput[];
  justification: string;
  linkedRequestId?: string | null;
}

export interface UpdateDraftInput {
  lines: DraftLineInput[];
  justification: string;
}

export interface ReceiptCommandInput {
  operationId: string;
  lines: ReceiptLineInput[];
  /** Q-01 for the receiving office when it is a branch. */
  branchStockTracking?: boolean;
}

export interface StockAdjustmentInput {
  officeId: string;
  itemId: string;
  /** Signed change to the available balance; never zero. */
  delta: number;
  reason: string;
}

export interface DiscrepancyCommandInput {
  operationId: string;
  lineId: string;
  reason: string;
  resolution:
    | { type: "acceptShortage" }
    | {
        type: "stockAdjustment";
        adjustment?: { availableDelta: number; damagedDelta: number };
      };
  branchStockTracking?: boolean;
}

export interface RequestStore {
  getSnapshot(): RequestStoreSnapshot;
  replaceSnapshot(next: RequestStoreSnapshot): void;
  listRequests(): StockRequest[];
  getRequest(id: string): StockRequest | null;
  listBalances(officeId?: string): OfficeStockBalance[];
  /** FR-11: reasoned adjustment that appends one ledger row with before/after values. */
  adjustStock(actor: Actor, input: StockAdjustmentInput): CommandResult<StockLedgerEntry>;
  /** Q-04: a received purchase posts central stock and a ledger row. */
  recordPurchase(actor: Actor, input: PurchaseInput): CommandResult<PurchaseRecord>;
  /** Q-07: a completed count posts a reasoned adjustment per variance. */
  completeStockCount(
    actor: Actor,
    input: StockCountInput,
  ): CommandResult<StockCountSession>;
  /** Requests the actor's office may see; everything else reads as not-found. */
  listVisibleRequests(actor: Actor): StockRequest[];
  getVisibleRequest(actor: Actor, id: string): StockRequest | null;
  /** §3 command guard, at the repository boundary. */
  check(actor: Actor, action: RequestAction, requestId?: string): AccessDecision;
  createDraft(actor: Actor, input: CreateDraftInput): CommandResult<StockRequest>;
  updateDraft(
    actor: Actor,
    id: string,
    input: UpdateDraftInput,
  ): CommandResult<StockRequest>;
  discardDraft(actor: Actor, id: string): CommandResult<null>;
  submit(actor: Actor, id: string): CommandResult<StockRequest>;
  startReview(
    actor: Actor,
    id: string,
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  reserveAvailable(
    actor: Actor,
    id: string,
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  releaseReservation(
    actor: Actor,
    id: string,
    lineId: string,
    quantity: number,
    reason: string,
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  prepareDispatch(
    actor: Actor,
    id: string,
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  cancelPreparation(
    actor: Actor,
    id: string,
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  confirmDispatch(
    actor: Actor,
    id: string,
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  confirmReceipt(
    actor: Actor,
    id: string,
    input: ReceiptCommandInput,
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  resolveDiscrepancy(
    actor: Actor,
    id: string,
    input: DiscrepancyCommandInput,
  ): CommandResult<StockRequest>;
  cancel(
    actor: Actor,
    id: string,
    reason: string,
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  decide(
    actor: Actor,
    id: string,
    lines: DecisionLineInput[],
    options?: { comment?: string; expectedVersion?: number },
  ): CommandResult<StockRequest>;
  amend(
    actor: Actor,
    id: string,
    lines: AmendmentLineInput[],
    expectedVersion?: number,
  ): CommandResult<StockRequest>;
  reset(): RequestStoreSnapshot;
}

function newId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  return `${prefix}-${random}`;
}

function normalizeDraftLines(
  lines: DraftLineInput[],
): CommandResult<Array<{ itemId: string; requestedQuantity: number }>> {
  const merged = new Map<string, number>();
  for (const line of lines) {
    if (
      line.itemId.trim() === "" ||
      !Number.isInteger(line.requestedQuantity) ||
      line.requestedQuantity < 1
    ) {
      return { ok: false, code: "quantity_out_of_range" };
    }
    merged.set(line.itemId, (merged.get(line.itemId) ?? 0) + line.requestedQuantity);
  }
  if (merged.size === 0) return { ok: false, code: "quantity_out_of_range" };
  return {
    ok: true,
    data: [...merged.entries()].map(([itemId, requestedQuantity]) => ({
      itemId,
      requestedQuantity,
    })),
  };
}

function hasJustification(value: string): boolean {
  return value.trim().length > 0;
}

/** Branch requests go to the branch's zone; replenishment goes to Admin. */
function fulfillingOfficeFor(actor: Actor, kind: RequestKind): string {
  if (kind === "replenishment") return "admin";
  return OFFICES.find((office) => office.id === actor.officeId)?.parentId ?? "";
}

function createActionFor(kind: RequestKind): RequestAction {
  return kind === "branch" ? "createBranchRequest" : "createReplenishmentRequest";
}

function shortageOpen(line: StockRequest["lines"][number]): boolean {
  return (
    line.dispatchedQuantity - line.receivedQuantity - line.acceptedShortageQuantity > 0
  );
}

function damageDisposed(request: Pick<StockRequest, "events">, lineId: string): boolean {
  return request.events.some(
    (event) =>
      event.action === "discrepancy_resolved" &&
      event.disposition === "stockAdjustment" &&
      event.changes.some(
        (change) => change.lineId === lineId && change.field === "damagedQuantity",
      ),
  );
}

function openDiscrepancies(request: Pick<StockRequest, "lines" | "events">): number {
  return request.lines.filter(
    (line) =>
      shortageOpen(line) ||
      (line.damagedQuantity > 0 && !damageDisposed(request, line.id)),
  ).length;
}

function isFullyAccounted(request: Pick<StockRequest, "lines">, open: number): boolean {
  return (
    open === 0 &&
    request.lines.every(
      (line) =>
        line.receivedQuantity + line.acceptedShortageQuantity === line.dispatchedQuantity,
    )
  );
}

/** Zones and Admin always track; a branch posts only with Q-01 on. */
function receivingTracks(officeId: string, branchFlag: boolean): boolean {
  const office = OFFICES.find((candidate) => candidate.id === officeId);
  return office?.role === "branch" ? branchFlag : true;
}

/** M4 decision 7: Admin manages central stock, a zone manager manages their own zone. */
function mayAdjustStock(actor: Actor, officeId: string): boolean {
  if (actor.role === "admin_inv_manager") return officeId === "admin";
  if (actor.role === "zone_inv_manager") return officeId === actor.officeId;
  return false;
}

function requestEvent(
  action: RequestEvent["action"],
  actor: Actor,
  at: string,
  fromStatus: RequestStatus | null,
  toStatus: RequestStatus | null,
  changes: RequestEvent["changes"] = [],
): RequestEvent {
  return {
    id: newId("event"),
    action,
    actorId: actor.id,
    officeId: actor.officeId,
    at,
    fromStatus,
    toStatus,
    reason: null,
    changes,
  };
}

export const DEFAULT_REQUEST_STORAGE_KEY = "stationery.requestStore.v1";

function defaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function defaultNow(): Date {
  return new Date();
}

function cloneSnapshot(snapshot: RequestStoreSnapshot): RequestStoreSnapshot {
  return structuredClone(snapshot);
}

function isSnapshotShape(value: unknown): value is RequestStoreSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<RequestStoreSnapshot>;
  return (
    Array.isArray(candidate.requests) &&
    Array.isArray(candidate.balances) &&
    typeof candidate.nextReferenceSeq === "number" &&
    (candidate.ledger === undefined || Array.isArray(candidate.ledger)) &&
    (candidate.operations === undefined || Array.isArray(candidate.operations)) &&
    (candidate.purchases === undefined || Array.isArray(candidate.purchases)) &&
    (candidate.stockCounts === undefined || Array.isArray(candidate.stockCounts))
  );
}

function loadOrSeed(
  storage: StorageLike | null,
  storageKey: string,
  now: () => Date,
): RequestStoreSnapshot {
  if (storage !== null) {
    const raw = storage.getItem(storageKey);
    if (raw !== null) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (isSnapshotShape(parsed)) {
          const snapshot: RequestStoreSnapshot = {
            ...parsed,
            ledger: parsed.ledger ?? [],
            operations: parsed.operations ?? [],
            purchases: parsed.purchases ?? [],
            stockCounts: parsed.stockCounts ?? [],
          };
          assertStoreInvariants(snapshot.requests, snapshot.balances);
          return snapshot;
        }
      } catch {
        // Fall back to clean fixtures when persisted state is unreadable or stale.
      }
    }
  }

  const seeded = createRequestFixture(now());
  assertStoreInvariants(seeded.requests, seeded.balances);
  storage?.setItem(storageKey, JSON.stringify(seeded));
  return seeded;
}

export function createRequestStore(options: RequestStoreOptions = {}): RequestStore {
  const now = options.now ?? defaultNow;
  const storage = options.storage === undefined ? defaultStorage() : options.storage;
  const storageKey = options.storageKey ?? DEFAULT_REQUEST_STORAGE_KEY;

  let state = loadOrSeed(storage, storageKey, now);

  function commit(next: RequestStoreSnapshot): void {
    const copy = cloneSnapshot(next);
    assertStoreInvariants(copy.requests, copy.balances);
    state = copy;
    storage?.setItem(storageKey, JSON.stringify(copy));
  }

  return {
    getSnapshot() {
      return cloneSnapshot(state);
    },
    replaceSnapshot(next) {
      commit(next);
    },
    listRequests() {
      return cloneSnapshot(state).requests;
    },
    getRequest(id) {
      const match = state.requests.find((request) => request.id === id);
      return match ? structuredClone(match) : null;
    },
    listBalances(officeId) {
      const copy = cloneSnapshot(state).balances;
      return officeId === undefined
        ? copy
        : copy.filter((balance) => balance.officeId === officeId);
    },
    listVisibleRequests(actor) {
      return state.requests
        .filter((request) => isVisible(actor, request))
        .map((request) => structuredClone(request));
    },
    getVisibleRequest(actor, id) {
      const match = state.requests.find((request) => request.id === id);
      if (!match || !isVisible(actor, match)) return null;
      return structuredClone(match);
    },
    check(actor, action, requestId) {
      if (action === "viewCatalog" || requestId === undefined) {
        return authorize(actor, action);
      }
      const match = state.requests.find((request) => request.id === requestId);
      if (!match) return { ok: false, code: "not_found" };
      return authorize(actor, action, match);
    },
    createDraft(actor, input) {
      const guard = authorize(actor, createActionFor(input.kind));
      if (!guard.ok) return guard;
      if (!hasJustification(input.justification)) {
        return { ok: false, code: "reason_required" };
      }
      const normalized = normalizeDraftLines(input.lines);
      if (!normalized.ok) return normalized;

      const id = newId("req");
      const at = now().toISOString();
      const facts: RequestFacts = {
        id,
        reference: "",
        kind: input.kind,
        fromOfficeId: actor.officeId,
        toOfficeId: fulfillingOfficeFor(actor, input.kind),
        createdBy: actor.id,
        createdAt: at,
        submittedAt: null,
        reviewStartedAt: null,
        decidedAt: null,
        decidedBy: null,
        dispatchPreparedAt: null,
        dispatchedAt: null,
        receivedAt: null,
        receiptFinalizedAt: null,
        completedAt: null,
        cancelledAt: null,
        justification: input.justification.trim(),
        linkedRequestId: input.linkedRequestId ?? null,
        openDiscrepancyCount: 0,
        lines: normalized.data.map((line, index) => ({
          id: `${id}-line-${index + 1}`,
          itemId: line.itemId,
          requestedQuantity: line.requestedQuantity,
          approvedQuantity: 0,
          reservedQuantity: 0,
          dispatchedQuantity: 0,
          receivedQuantity: 0,
          damagedQuantity: 0,
          acceptedShortageQuantity: 0,
          decisionReason: null,
        })),
        events: [requestEvent("created", actor, at, null, "Draft")],
        version: 1,
      };
      const request: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({ ...state, requests: [...state.requests, request] });
      return { ok: true, data: structuredClone(request) };
    },
    updateDraft(actor, id, input) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "editOwnDraft", match);
      if (!guard.ok) return guard;
      if (match.status !== "Draft") return { ok: false, code: "invalid_status" };
      if (!hasJustification(input.justification)) {
        return { ok: false, code: "reason_required" };
      }
      const normalized = normalizeDraftLines(input.lines);
      if (!normalized.ok) return normalized;

      const previous = new Map(match.lines.map((line) => [line.itemId, line]));
      let maxLineNumber = match.lines.reduce((max, line) => {
        const suffix = Number(line.id.split("-line-").at(-1));
        return Number.isInteger(suffix) && suffix > max ? suffix : max;
      }, match.lines.length);
      const changes: RequestEvent["changes"] = [];
      const lines = normalized.data.map((line) => {
        const before = previous.get(line.itemId);
        if (before === undefined) {
          maxLineNumber += 1;
          return {
            id: `${match.id}-line-${maxLineNumber}`,
            itemId: line.itemId,
            requestedQuantity: line.requestedQuantity,
            approvedQuantity: 0,
            reservedQuantity: 0,
            dispatchedQuantity: 0,
            receivedQuantity: 0,
            damagedQuantity: 0,
            acceptedShortageQuantity: 0,
            decisionReason: null,
          };
        }
        previous.delete(line.itemId);
        if (before.requestedQuantity !== line.requestedQuantity) {
          changes.push({
            lineId: before.id,
            field: "requestedQuantity",
            from: before.requestedQuantity,
            to: line.requestedQuantity,
          });
        }
        return { ...before, requestedQuantity: line.requestedQuantity };
      });
      for (const removed of previous.values()) {
        changes.push({
          lineId: removed.id,
          field: "requestedQuantity",
          from: removed.requestedQuantity,
          to: 0,
        });
      }

      const facts: RequestFacts = {
        ...match,
        lines,
        justification: input.justification.trim(),
        events: [
          ...match.events,
          requestEvent("edited", actor, now().toISOString(), "Draft", "Draft", changes),
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    discardDraft(actor, id) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "editOwnDraft", match);
      if (!guard.ok) return guard;
      if (match.status !== "Draft") return { ok: false, code: "invalid_status" };

      commit({
        ...state,
        requests: state.requests.filter((request) => request.id !== id),
      });
      return { ok: true, data: null };
    },
    submit(actor, id) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "submitOwnDraft", match);
      if (!guard.ok) return guard;
      if (match.status !== "Draft") return { ok: false, code: "invalid_status" };
      if (match.lines.length === 0) {
        return { ok: false, code: "quantity_out_of_range" };
      }
      if (!hasJustification(match.justification)) {
        return { ok: false, code: "reason_required" };
      }

      const submittedAt = now().toISOString();
      const facts: RequestFacts = {
        ...match,
        reference: nextRequestReference(now().getUTCFullYear(), state.nextReferenceSeq),
        submittedAt,
        events: [
          ...match.events,
          requestEvent("submitted", actor, submittedAt, "Draft", "Submitted"),
        ],
        version: match.version + 1,
      };
      const submitted: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        nextReferenceSeq: state.nextReferenceSeq + 1,
        requests: state.requests.map((request) =>
          request.id === id ? submitted : request,
        ),
      });
      return { ok: true, data: structuredClone(submitted) };
    },
    startReview(actor, id, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "startReview", match);
      if (!guard.ok) return guard;
      if (match.status !== "Submitted") return { ok: false, code: "invalid_status" };
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }

      const at = now().toISOString();
      const facts: RequestFacts = {
        ...match,
        reviewStartedAt: at,
        events: [
          ...match.events,
          requestEvent("review_started", actor, at, "Submitted", "Under Review"),
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    decide(actor, id, inputLines, options = {}) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "decide", match);
      if (!guard.ok) return guard;
      if (match.status !== "Submitted" && match.status !== "Under Review") {
        return { ok: false, code: "invalid_status" };
      }
      if (
        options.expectedVersion !== undefined &&
        options.expectedVersion !== match.version
      ) {
        return { ok: false, code: "stale_version" };
      }

      const inputs = new Map(inputLines.map((line) => [line.lineId, line]));
      if (inputs.size !== match.lines.length) {
        return { ok: false, code: "quantity_out_of_range" };
      }
      for (const line of match.lines) {
        const input = inputs.get(line.id);
        if (!input) return { ok: false, code: "not_found" };
        if (!Number.isInteger(input.approvedQuantity) || input.approvedQuantity < 0) {
          return { ok: false, code: "quantity_out_of_range" };
        }
        if (input.approvedQuantity > line.requestedQuantity) {
          return { ok: false, code: "approval_exceeds_request" };
        }
        if (
          input.approvedQuantity < line.requestedQuantity &&
          (input.reason ?? "").trim() === ""
        ) {
          return { ok: false, code: "reason_required" };
        }
      }

      const balances = state.balances.map((row) => ({ ...row }));
      const availableAt = (itemId: string): number =>
        balances.find((row) => row.officeId === match.toOfficeId && row.itemId === itemId)
          ?.available ?? 0;
      const overStock = match.lines.some((line) => {
        const input = inputs.get(line.id)!;
        return input.approvedQuantity > availableAt(line.itemId);
      });
      if (overStock && !authorize(actor, "approveBeyondAvailableStock", match).ok) {
        return { ok: false, code: "insufficient_stock" };
      }
      if (overStock) {
        const hasReason =
          (options.comment ?? "").trim() !== "" ||
          inputLines.some((line) => (line.reason ?? "").trim() !== "");
        if (!hasReason) return { ok: false, code: "reason_required" };
      }

      const at = now().toISOString();
      const ledger: StockLedgerEntry[] = [...state.ledger];
      const nextLines = match.lines.map((line) => {
        const input = inputs.get(line.id)!;
        let reserved = line.reservedQuantity;
        if (input.approvedQuantity > 0) {
          let row = balances.find(
            (candidate) =>
              candidate.officeId === match.toOfficeId && candidate.itemId === line.itemId,
          );
          if (!row) {
            row = {
              officeId: match.toOfficeId,
              itemId: line.itemId,
              available: 0,
              reserved: 0,
              dispatched: 0,
              damaged: 0,
            };
            balances.push(row);
          }
          const take = Math.min(
            input.approvedQuantity - line.reservedQuantity,
            row.available,
          );
          if (take > 0) {
            row.available -= take;
            row.reserved += take;
            reserved += take;
            ledger.push({
              id: newId("ledger"),
              officeId: match.toOfficeId,
              itemId: line.itemId,
              requestId: match.id,
              lineId: line.id,
              kind: "reserve",
              quantity: take,
              actorId: actor.id,
              at,
              reason: null,
            });
          }
        }
        return {
          ...line,
          approvedQuantity: input.approvedQuantity,
          reservedQuantity: reserved,
          decisionReason: (input.reason ?? "").trim() || null,
        };
      });

      const baseFacts: RequestFacts = {
        ...match,
        lines: nextLines,
        reviewStartedAt: match.reviewStartedAt ?? at,
        decidedAt: at,
        decidedBy: actor.id,
      };
      const status = deriveStatus(baseFacts);
      const changes: RequestEvent["changes"] = [];
      for (const line of match.lines) {
        const input = inputs.get(line.id)!;
        if (line.approvedQuantity !== input.approvedQuantity) {
          changes.push({
            lineId: line.id,
            field: "approvedQuantity",
            from: line.approvedQuantity,
            to: input.approvedQuantity,
          });
        }
      }
      const reason =
        (options.comment ?? "").trim() ||
        inputLines
          .map((line) => (line.reason ?? "").trim())
          .filter((value) => value !== "")
          .join("; ") ||
        null;
      const facts: RequestFacts = {
        ...baseFacts,
        events: [
          ...match.events,
          {
            ...requestEvent("decided", actor, at, match.status, status, changes),
            reason,
          },
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        balances,
        ledger,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    amend(actor, id, inputLines, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "decide", match);
      if (!guard.ok) return guard;
      const amendable: RequestStatus[] = [
        "Approved",
        "Partially Approved",
        "Awaiting Stock",
        "Ready for Dispatch",
      ];
      if (!amendable.includes(match.status)) {
        return { ok: false, code: "invalid_status" };
      }
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }

      const inputs = new Map(inputLines.map((line) => [line.lineId, line]));
      if (inputs.size !== match.lines.length) {
        return { ok: false, code: "quantity_out_of_range" };
      }
      for (const line of match.lines) {
        const input = inputs.get(line.id);
        if (!input) return { ok: false, code: "not_found" };
        if (!Number.isInteger(input.approvedQuantity) || input.approvedQuantity < 0) {
          return { ok: false, code: "quantity_out_of_range" };
        }
        if (input.approvedQuantity > line.approvedQuantity) {
          return { ok: false, code: "approval_exceeds_request" };
        }
        if (input.reason.trim() === "") return { ok: false, code: "reason_required" };
      }

      const balances = state.balances.map((row) => ({ ...row }));
      const at = now().toISOString();
      const ledger: StockLedgerEntry[] = [...state.ledger];
      const nextLines = match.lines.map((line) => {
        const input = inputs.get(line.id)!;
        const reserved = Math.min(line.reservedQuantity, input.approvedQuantity);
        const release = line.reservedQuantity - reserved;
        if (release > 0) {
          const row = balances.find(
            (candidate) =>
              candidate.officeId === match.toOfficeId && candidate.itemId === line.itemId,
          );
          if (row) {
            row.reserved -= release;
            row.available += release;
          }
          ledger.push({
            id: newId("ledger"),
            officeId: match.toOfficeId,
            itemId: line.itemId,
            requestId: match.id,
            lineId: line.id,
            kind: "release",
            quantity: release,
            actorId: actor.id,
            at,
            reason: input.reason.trim(),
          });
        }
        return {
          ...line,
          approvedQuantity: input.approvedQuantity,
          reservedQuantity: reserved,
          decisionReason: input.reason.trim(),
        };
      });

      const baseFacts: RequestFacts = {
        ...match,
        lines: nextLines,
        dispatchPreparedAt: null,
      };
      const status = deriveStatus(baseFacts);
      const changes: RequestEvent["changes"] = [];
      for (const line of match.lines) {
        const input = inputs.get(line.id)!;
        if (line.approvedQuantity !== input.approvedQuantity) {
          changes.push({
            lineId: line.id,
            field: "approvedQuantity",
            from: line.approvedQuantity,
            to: input.approvedQuantity,
          });
        }
      }
      const facts: RequestFacts = {
        ...baseFacts,
        events: [
          ...match.events,
          {
            ...requestEvent("amended", actor, at, match.status, status, changes),
            reason:
              inputLines
                .map((line) => line.reason.trim())
                .filter((value) => value !== "")
                .join("; ") || null,
          },
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        balances,
        ledger,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    reserveAvailable(actor, id, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "reserveOrReleaseStock", match);
      if (!guard.ok) return guard;
      if (match.status !== "Awaiting Stock") return { ok: false, code: "invalid_status" };
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }

      const at = now().toISOString();
      const balances = state.balances.map((row) => ({ ...row }));
      const ledger: StockLedgerEntry[] = [...state.ledger];
      let moved = 0;
      const lines = match.lines.map((line) => {
        const shortfall = line.approvedQuantity - line.reservedQuantity;
        if (shortfall <= 0) return { ...line };
        const row = balances.find(
          (candidate) =>
            candidate.officeId === match.toOfficeId && candidate.itemId === line.itemId,
        );
        const take = Math.min(shortfall, row?.available ?? 0);
        if (take <= 0) return { ...line };
        if (row) {
          row.available -= take;
          row.reserved += take;
        }
        moved += take;
        ledger.push({
          id: newId("ledger"),
          officeId: match.toOfficeId,
          itemId: line.itemId,
          requestId: match.id,
          lineId: line.id,
          kind: "reserve",
          quantity: take,
          actorId: actor.id,
          at,
          reason: null,
        });
        return { ...line, reservedQuantity: line.reservedQuantity + take };
      });
      if (moved === 0) return { ok: false, code: "invalid_status" };

      const changes: RequestEvent["changes"] = [];
      for (const line of match.lines) {
        const after = lines.find((candidate) => candidate.id === line.id)!;
        if (after.reservedQuantity !== line.reservedQuantity) {
          changes.push({
            lineId: line.id,
            field: "reservedQuantity",
            from: line.reservedQuantity,
            to: after.reservedQuantity,
          });
        }
      }
      const baseFacts: RequestFacts = { ...match, lines };
      const nextStatus = deriveStatus(baseFacts);
      const facts: RequestFacts = {
        ...baseFacts,
        events: [
          ...match.events,
          requestEvent(
            "reservation_changed",
            actor,
            at,
            match.status,
            nextStatus,
            changes,
          ),
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        balances,
        ledger,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    releaseReservation(actor, id, lineId, quantity, reason, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "reserveOrReleaseStock", match);
      if (!guard.ok) return guard;
      if (match.dispatchedAt !== null) return { ok: false, code: "invalid_status" };
      if (reason.trim() === "") return { ok: false, code: "reason_required" };
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }
      const line = match.lines.find((candidate) => candidate.id === lineId);
      if (!line) return { ok: false, code: "not_found" };
      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > line.reservedQuantity
      ) {
        return { ok: false, code: "quantity_out_of_range" };
      }

      const at = now().toISOString();
      const balances = state.balances.map((row) => ({ ...row }));
      const row = balances.find(
        (candidate) =>
          candidate.officeId === match.toOfficeId && candidate.itemId === line.itemId,
      );
      if (row) {
        row.reserved -= quantity;
        row.available += quantity;
      }
      const lines = match.lines.map((candidate) =>
        candidate.id === lineId
          ? { ...candidate, reservedQuantity: candidate.reservedQuantity - quantity }
          : { ...candidate },
      );
      const ledger: StockLedgerEntry[] = [
        ...state.ledger,
        {
          id: newId("ledger"),
          officeId: match.toOfficeId,
          itemId: line.itemId,
          requestId: match.id,
          lineId,
          kind: "release",
          quantity,
          actorId: actor.id,
          at,
          reason: reason.trim(),
        },
      ];
      const baseFacts: RequestFacts = {
        ...match,
        lines,
        dispatchPreparedAt: null,
      };
      const nextStatus = deriveStatus(baseFacts);
      const facts: RequestFacts = {
        ...baseFacts,
        events: [
          ...match.events,
          {
            ...requestEvent("reservation_changed", actor, at, match.status, nextStatus, [
              {
                lineId,
                field: "reservedQuantity",
                from: line.reservedQuantity,
                to: line.reservedQuantity - quantity,
              },
            ]),
            reason: reason.trim(),
          },
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        balances,
        ledger,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    prepareDispatch(actor, id, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "prepareOrConfirmDispatch", match);
      if (!guard.ok) return guard;
      if (match.status !== "Approved" && match.status !== "Partially Approved") {
        return { ok: false, code: "invalid_status" };
      }
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }
      const fullyReserved = match.lines.every(
        (line) =>
          line.approvedQuantity > 0 && line.reservedQuantity === line.approvedQuantity,
      );
      if (!fullyReserved) return { ok: false, code: "invalid_status" };

      const at = now().toISOString();
      const baseFacts: RequestFacts = { ...match, dispatchPreparedAt: at };
      const status = deriveStatus(baseFacts);
      const facts: RequestFacts = {
        ...baseFacts,
        events: [
          ...match.events,
          requestEvent("dispatch_prepared", actor, at, match.status, status),
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    cancelPreparation(actor, id, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "prepareOrConfirmDispatch", match);
      if (!guard.ok) return guard;
      if (match.status !== "Ready for Dispatch") {
        return { ok: false, code: "invalid_status" };
      }
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }

      const at = now().toISOString();
      const baseFacts: RequestFacts = { ...match, dispatchPreparedAt: null };
      const status = deriveStatus(baseFacts);
      const facts: RequestFacts = {
        ...baseFacts,
        events: [
          ...match.events,
          requestEvent("dispatch_preparation_cancelled", actor, at, match.status, status),
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    confirmDispatch(actor, id, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "prepareOrConfirmDispatch", match);
      if (!guard.ok) return guard;
      if (match.status !== "Ready for Dispatch") {
        return { ok: false, code: "invalid_status" };
      }
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }

      const at = now().toISOString();
      const balances = state.balances.map((row) => ({ ...row }));
      const ledger: StockLedgerEntry[] = [...state.ledger];
      const lines = match.lines.map((line) => {
        const shipped = line.reservedQuantity;
        if (shipped > 0) {
          const row = balances.find(
            (candidate) =>
              candidate.officeId === match.toOfficeId && candidate.itemId === line.itemId,
          );
          if (row) {
            row.reserved -= shipped;
            row.dispatched += shipped;
          }
          ledger.push({
            id: newId("ledger"),
            officeId: match.toOfficeId,
            itemId: line.itemId,
            requestId: match.id,
            lineId: line.id,
            kind: "dispatch",
            quantity: shipped,
            actorId: actor.id,
            at,
            reason: null,
          });
        }
        return {
          ...line,
          dispatchedQuantity: line.dispatchedQuantity + shipped,
        };
      });
      const baseFacts: RequestFacts = { ...match, lines, dispatchedAt: at };
      const status = deriveStatus(baseFacts);
      const facts: RequestFacts = {
        ...baseFacts,
        events: [
          ...match.events,
          requestEvent("dispatch_confirmed", actor, at, match.status, status),
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        balances,
        ledger,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    confirmReceipt(actor, id, input, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "confirmReceipt", match);
      if (!guard.ok) return guard;

      const fingerprint = JSON.stringify({
        lines: [...input.lines]
          .map((line) => ({
            lineId: line.lineId,
            receivedQuantity: line.receivedQuantity,
            damagedQuantity: line.damagedQuantity,
          }))
          .sort((left, right) => left.lineId.localeCompare(right.lineId)),
        branchStockTracking: input.branchStockTracking === true,
      });
      const prior = state.operations.find(
        (operation) => operation.operationId === input.operationId,
      );
      if (prior) {
        return prior.requestId === id && prior.fingerprint === fingerprint
          ? { ok: true, data: structuredClone(match) }
          : { ok: false, code: "invalid_status" };
      }
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }
      if (match.receiptFinalizedAt !== null) {
        return { ok: false, code: "invalid_status" };
      }
      if (match.status !== "Dispatched" && match.status !== "Partially Received") {
        return { ok: false, code: "invalid_status" };
      }

      const inputs = new Map(input.lines.map((line) => [line.lineId, line]));
      if (inputs.size !== match.lines.length) {
        return { ok: false, code: "quantity_out_of_range" };
      }
      for (const line of match.lines) {
        const entry = inputs.get(line.id);
        if (!entry) return { ok: false, code: "not_found" };
        if (
          !Number.isInteger(entry.receivedQuantity) ||
          !Number.isInteger(entry.damagedQuantity) ||
          entry.receivedQuantity < 0 ||
          entry.damagedQuantity < 0
        ) {
          return { ok: false, code: "quantity_out_of_range" };
        }
        if (entry.receivedQuantity > line.dispatchedQuantity) {
          return { ok: false, code: "receipt_exceeds_dispatch" };
        }
        if (
          entry.damagedQuantity > entry.receivedQuantity ||
          entry.receivedQuantity < line.receivedQuantity ||
          entry.damagedQuantity < line.damagedQuantity ||
          entry.damagedQuantity - line.damagedQuantity >
            entry.receivedQuantity - line.receivedQuantity
        ) {
          return { ok: false, code: "receipt_exceeds_dispatch" };
        }
        if (
          line.acceptedShortageQuantity > 0 &&
          (entry.receivedQuantity !== line.receivedQuantity ||
            entry.damagedQuantity !== line.damagedQuantity)
        ) {
          return { ok: false, code: "invalid_status" };
        }
      }

      const at = now().toISOString();
      const tracks = receivingTracks(
        match.fromOfficeId,
        input.branchStockTracking === true,
      );
      const balances = state.balances.map((row) => ({ ...row }));
      const ledger: StockLedgerEntry[] = [...state.ledger];
      const changes: RequestEventChange[] = [];
      const lines = match.lines.map((line) => {
        const entry = inputs.get(line.id)!;
        const receivedDelta = entry.receivedQuantity - line.receivedQuantity;
        const damagedDelta = entry.damagedQuantity - line.damagedQuantity;
        if (receivedDelta !== 0) {
          changes.push({
            lineId: line.id,
            field: "receivedQuantity",
            from: line.receivedQuantity,
            to: entry.receivedQuantity,
          });
        }
        if (damagedDelta !== 0) {
          changes.push({
            lineId: line.id,
            field: "damagedQuantity",
            from: line.damagedQuantity,
            to: entry.damagedQuantity,
          });
        }
        if (tracks && (receivedDelta !== 0 || damagedDelta !== 0)) {
          let row = balances.find(
            (candidate) =>
              candidate.officeId === match.fromOfficeId &&
              candidate.itemId === line.itemId,
          );
          if (!row) {
            row = {
              officeId: match.fromOfficeId,
              itemId: line.itemId,
              available: 0,
              reserved: 0,
              dispatched: 0,
              damaged: 0,
            };
            balances.push(row);
          }
          row.available += receivedDelta - damagedDelta;
          row.damaged += damagedDelta;
          ledger.push({
            id: newId("ledger"),
            officeId: match.fromOfficeId,
            itemId: line.itemId,
            requestId: match.id,
            lineId: line.id,
            kind: "receipt",
            quantity: receivedDelta,
            actorId: actor.id,
            at,
            reason: null,
          });
        }
        return {
          ...line,
          receivedQuantity: entry.receivedQuantity,
          damagedQuantity: entry.damagedQuantity,
        };
      });

      const events: RequestEvent[] = [
        ...match.events,
        requestEvent("receipt_confirmed", actor, at, match.status, null, changes),
      ];
      const draft: StockRequest = { ...match, lines, events };
      const open = openDiscrepancies(draft);
      if (open > 0) {
        events.push(requestEvent("discrepancy_recorded", actor, at, null, null));
      }

      const baseFacts: RequestFacts = {
        ...match,
        lines,
        events,
        openDiscrepancyCount: open,
      };
      const status = deriveStatus(baseFacts);
      if (isFullyAccounted(baseFacts, open)) {
        baseFacts.receiptFinalizedAt = at;
        baseFacts.completedAt = at;
        baseFacts.events = [
          ...events,
          requestEvent("completed", actor, at, status, "Completed"),
        ];
      }
      const facts: RequestFacts = { ...baseFacts, version: match.version + 1 };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        balances,
        ledger,
        operations: [
          ...state.operations,
          { operationId: input.operationId, requestId: id, fingerprint },
        ],
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    resolveDiscrepancy(actor, id, input) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "resolveDiscrepancy", match);
      if (!guard.ok) return guard;

      const fingerprint = JSON.stringify({
        lineId: input.lineId,
        reason: input.reason.trim(),
        resolution: input.resolution,
        branchStockTracking: input.branchStockTracking === true,
      });
      const prior = state.operations.find(
        (operation) => operation.operationId === input.operationId,
      );
      if (prior) {
        return prior.requestId === id && prior.fingerprint === fingerprint
          ? { ok: true, data: structuredClone(match) }
          : { ok: false, code: "invalid_status" };
      }
      if (match.receiptFinalizedAt !== null) {
        return { ok: false, code: "invalid_status" };
      }
      if (
        match.status !== "Dispatched" &&
        match.status !== "Partially Received" &&
        match.status !== "Received"
      ) {
        return { ok: false, code: "invalid_status" };
      }
      if (input.reason.trim() === "") return { ok: false, code: "reason_required" };
      const line = match.lines.find((candidate) => candidate.id === input.lineId);
      if (!line) return { ok: false, code: "not_found" };

      const at = now().toISOString();
      const balances = state.balances.map((row) => ({ ...row }));
      const ledger: StockLedgerEntry[] = [...state.ledger];
      let lines: StockRequest["lines"];
      let event: RequestEvent;

      if (input.resolution.type === "acceptShortage") {
        if (!shortageOpen(line)) return { ok: false, code: "invalid_status" };
        const accepted = line.dispatchedQuantity - line.receivedQuantity;
        lines = match.lines.map((candidate) =>
          candidate.id === line.id
            ? { ...candidate, acceptedShortageQuantity: accepted }
            : { ...candidate },
        );
        event = {
          ...requestEvent("discrepancy_resolved", actor, at, match.status, match.status, [
            {
              lineId: line.id,
              field: "acceptedShortageQuantity",
              from: line.acceptedShortageQuantity,
              to: accepted,
            },
          ]),
          disposition: "acceptShortage",
          reason: input.reason.trim(),
        };
      } else {
        if (line.damagedQuantity === 0 || damageDisposed(match, line.id)) {
          return { ok: false, code: "invalid_status" };
        }
        const adjustment = input.resolution.adjustment ?? {
          availableDelta: 0,
          damagedDelta: 0,
        };
        if (
          !Number.isInteger(adjustment.availableDelta) ||
          !Number.isInteger(adjustment.damagedDelta)
        ) {
          return { ok: false, code: "quantity_out_of_range" };
        }
        const tracks = receivingTracks(
          match.fromOfficeId,
          input.branchStockTracking === true,
        );
        if (
          !tracks &&
          (adjustment.availableDelta !== 0 || adjustment.damagedDelta !== 0)
        ) {
          return { ok: false, code: "invalid_status" };
        }
        let adjustmentLedgerEntryId: string | null = null;
        if (
          tracks &&
          (adjustment.availableDelta !== 0 || adjustment.damagedDelta !== 0)
        ) {
          let row = balances.find(
            (candidate) =>
              candidate.officeId === match.fromOfficeId &&
              candidate.itemId === line.itemId,
          );
          if (!row) {
            row = {
              officeId: match.fromOfficeId,
              itemId: line.itemId,
              available: 0,
              reserved: 0,
              dispatched: 0,
              damaged: 0,
            };
            balances.push(row);
          }
          const beforeAvailable = row.available;
          const nextAvailable = beforeAvailable + adjustment.availableDelta;
          const nextDamaged = row.damaged + adjustment.damagedDelta;
          if (nextAvailable < 0 || nextDamaged < 0) {
            return { ok: false, code: "quantity_out_of_range" };
          }
          row.available = nextAvailable;
          row.damaged = nextDamaged;
          adjustmentLedgerEntryId = newId("ledger");
          ledger.push({
            id: adjustmentLedgerEntryId,
            officeId: match.fromOfficeId,
            itemId: line.itemId,
            requestId: match.id,
            lineId: line.id,
            kind: "adjustment",
            quantity: adjustment.damagedDelta || adjustment.availableDelta,
            actorId: actor.id,
            at,
            reason: input.reason.trim(),
            before: beforeAvailable,
            after: nextAvailable,
          });
        }
        lines = match.lines.map((candidate) =>
          candidate.id === line.id ? { ...candidate } : { ...candidate },
        );
        event = {
          ...requestEvent("discrepancy_resolved", actor, at, match.status, match.status, [
            {
              lineId: line.id,
              field: "damagedQuantity",
              from: line.damagedQuantity,
              to: 0,
            },
          ]),
          disposition: "stockAdjustment",
          reason: input.reason.trim(),
          adjustmentLedgerEntryId,
        };
      }

      const events = [...match.events, event];
      const draft: StockRequest = { ...match, lines, events };
      const open = openDiscrepancies(draft);
      const baseFacts: RequestFacts = {
        ...match,
        lines,
        events,
        openDiscrepancyCount: open,
      };
      if (isFullyAccounted(baseFacts, open)) {
        baseFacts.receiptFinalizedAt = at;
        baseFacts.completedAt = at;
        baseFacts.events = [
          ...events,
          requestEvent("completed", actor, at, deriveStatus(baseFacts), "Completed"),
        ];
      }
      const facts: RequestFacts = { ...baseFacts, version: match.version + 1 };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        balances,
        ledger,
        operations: [
          ...state.operations,
          { operationId: input.operationId, requestId: id, fingerprint },
        ],
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    cancel(actor, id, reason, expectedVersion) {
      const match = state.requests.find((request) => request.id === id);
      if (!match) return { ok: false, code: "not_found" };
      const guard = authorize(actor, "cancelBeforeDispatch", match);
      if (!guard.ok) return guard;
      const cancellable: RequestStatus[] = [
        "Submitted",
        "Under Review",
        "Approved",
        "Partially Approved",
        "Awaiting Stock",
        "Ready for Dispatch",
      ];
      if (!cancellable.includes(match.status)) {
        return { ok: false, code: "invalid_status" };
      }
      if (
        (match.status === "Submitted" || match.status === "Under Review") &&
        match.createdBy !== actor.id
      ) {
        return { ok: false, code: "forbidden_role" };
      }
      if (reason.trim() === "") return { ok: false, code: "reason_required" };
      if (expectedVersion !== undefined && expectedVersion !== match.version) {
        return { ok: false, code: "stale_version" };
      }

      const at = now().toISOString();
      const balances = state.balances.map((row) => ({ ...row }));
      const ledger: StockLedgerEntry[] = [...state.ledger];
      const changes: RequestEventChange[] = [];
      const lines = match.lines.map((line) => {
        if (line.reservedQuantity > 0) {
          const row = balances.find(
            (candidate) =>
              candidate.officeId === match.toOfficeId && candidate.itemId === line.itemId,
          );
          if (row) {
            row.reserved -= line.reservedQuantity;
            row.available += line.reservedQuantity;
          }
          ledger.push({
            id: newId("ledger"),
            officeId: match.toOfficeId,
            itemId: line.itemId,
            requestId: match.id,
            lineId: line.id,
            kind: "release",
            quantity: line.reservedQuantity,
            actorId: actor.id,
            at,
            reason: reason.trim(),
          });
          changes.push({
            lineId: line.id,
            field: "reservedQuantity",
            from: line.reservedQuantity,
            to: 0,
          });
        }
        return { ...line, reservedQuantity: 0 };
      });

      const facts: RequestFacts = {
        ...match,
        lines,
        cancelledAt: at,
        events: [
          ...match.events,
          {
            ...requestEvent("cancelled", actor, at, match.status, "Cancelled", changes),
            reason: reason.trim(),
          },
        ],
        version: match.version + 1,
      };
      const updated: StockRequest = { ...facts, status: deriveStatus(facts) };
      commit({
        ...state,
        balances,
        ledger,
        requests: state.requests.map((request) =>
          request.id === id ? updated : request,
        ),
      });
      return { ok: true, data: structuredClone(updated) };
    },
    adjustStock(actor, input) {
      if (!mayAdjustStock(actor, input.officeId)) {
        return { ok: false, code: "forbidden_role" };
      }
      const reason = input.reason.trim();
      if (reason === "") return { ok: false, code: "reason_required" };
      if (createCatalogStore({ now }).get(input.itemId) === null) {
        return { ok: false, code: "not_found" };
      }
      if (!Number.isInteger(input.delta) || input.delta === 0) {
        return { ok: false, code: "quantity_out_of_range" };
      }

      const balances = state.balances.map((row) => ({ ...row }));
      let balance = balances.find(
        (row) => row.officeId === input.officeId && row.itemId === input.itemId,
      );
      if (!balance) {
        balance = {
          officeId: input.officeId,
          itemId: input.itemId,
          available: 0,
          reserved: 0,
          dispatched: 0,
          damaged: 0,
        };
        balances.push(balance);
      }
      const before = balance.available;
      const after = before + input.delta;
      if (after < 0) return { ok: false, code: "quantity_out_of_range" };
      balance.available = after;

      const entry: StockLedgerEntry = {
        id: newId("ledger"),
        officeId: input.officeId,
        itemId: input.itemId,
        requestId: "",
        lineId: "",
        kind: "adjustment",
        quantity: input.delta,
        actorId: actor.id,
        at: now().toISOString(),
        reason,
        before,
        after,
      };
      commit({
        ...state,
        balances,
        ledger: [...state.ledger, entry],
      });
      return { ok: true, data: structuredClone(entry) };
    },
    recordPurchase(actor, input) {
      if (actor.role !== "admin_inv_manager") {
        return { ok: false, code: "forbidden_role" };
      }
      const item = createCatalogStore({ now }).get(input.itemId);
      if (item === null || !item.active) return { ok: false, code: "not_found" };
      if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
        return { ok: false, code: "quantity_out_of_range" };
      }
      const reference = input.reference.trim();
      if (reference === "") return { ok: false, code: "reference_required" };
      const purchasedOn = input.purchasedOn.trim();
      const purchasedAt = Date.parse(purchasedOn);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(purchasedOn) ||
        Number.isNaN(purchasedAt) ||
        new Date(purchasedAt).toISOString().slice(0, 10) !== purchasedOn ||
        purchasedAt > now().getTime()
      ) {
        return { ok: false, code: "date_invalid" };
      }

      const officeId = "admin";
      const balances = state.balances.map((row) => ({ ...row }));
      let balance = balances.find(
        (row) => row.officeId === officeId && row.itemId === input.itemId,
      );
      if (!balance) {
        balance = {
          officeId,
          itemId: input.itemId,
          available: 0,
          reserved: 0,
          dispatched: 0,
          damaged: 0,
        };
        balances.push(balance);
      }
      const before = balance.available;
      const after = before + input.quantity;
      balance.available = after;

      const at = now().toISOString();
      const purchase: PurchaseRecord = {
        id: newId("purchase"),
        officeId,
        itemId: input.itemId,
        quantity: input.quantity,
        purchasedOn,
        reference,
        actorId: actor.id,
        at,
        before,
        after,
      };
      const entry: StockLedgerEntry = {
        id: newId("ledger"),
        officeId,
        itemId: input.itemId,
        requestId: "",
        lineId: "",
        kind: "purchase",
        quantity: input.quantity,
        actorId: actor.id,
        at,
        reason: reference,
        before,
        after,
      };
      commit({
        ...state,
        balances,
        ledger: [...state.ledger, entry],
        purchases: [...state.purchases, purchase],
      });
      return { ok: true, data: structuredClone(purchase) };
    },
    completeStockCount(actor, input) {
      if (!mayAdjustStock(actor, input.officeId)) {
        return { ok: false, code: "forbidden_role" };
      }
      const catalog = createCatalogStore({ now });
      const counted = new Map<string, number>();
      for (const line of input.lines) {
        if (!Number.isInteger(line.counted) || line.counted < 0) {
          return { ok: false, code: "quantity_out_of_range" };
        }
        if (catalog.get(line.itemId) === null) return { ok: false, code: "not_found" };
        counted.set(line.itemId, line.counted);
      }
      if (counted.size === 0) return { ok: false, code: "count_empty" };

      const balances = state.balances.map((row) => ({ ...row }));
      const ledger = [...state.ledger];
      const at = now().toISOString();
      const lines: StockCountLine[] = [];

      for (const [itemId, value] of counted) {
        let balance = balances.find(
          (row) => row.officeId === input.officeId && row.itemId === itemId,
        );
        if (!balance) {
          balance = {
            officeId: input.officeId,
            itemId,
            available: 0,
            reserved: 0,
            dispatched: 0,
            damaged: 0,
          };
          balances.push(balance);
        }
        const expected = balance.available;
        const variance = value - expected;
        lines.push({ itemId, expected, counted: value, variance });
        if (variance === 0) continue;
        balance.available = value;
        ledger.push({
          id: newId("ledger"),
          officeId: input.officeId,
          itemId,
          requestId: "",
          lineId: "",
          kind: "adjustment",
          quantity: variance,
          actorId: actor.id,
          at,
          reason: "Stock count variance",
          before: expected,
          after: value,
        });
      }

      const session: StockCountSession = {
        id: newId("count"),
        officeId: input.officeId,
        actorId: actor.id,
        at,
        lines,
      };
      commit({
        ...state,
        balances,
        ledger,
        stockCounts: [...state.stockCounts, session],
      });
      return { ok: true, data: structuredClone(session) };
    },
    reset() {
      const fresh = createRequestFixture(now());
      commit(fresh);
      return cloneSnapshot(fresh);
    },
  };
}
