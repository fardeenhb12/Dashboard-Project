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
  type CommandResult,
  type DraftLineInput,
  type OfficeStockBalance,
  type RequestEvent,
  type RequestFacts,
  type RequestKind,
  type RequestStoreSnapshot,
  type RequestStatus,
  type StockRequest,
} from "../domain/request";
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

export interface RequestStore {
  getSnapshot(): RequestStoreSnapshot;
  replaceSnapshot(next: RequestStoreSnapshot): void;
  listRequests(): StockRequest[];
  getRequest(id: string): StockRequest | null;
  listBalances(officeId?: string): OfficeStockBalance[];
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
    typeof candidate.nextReferenceSeq === "number"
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
          assertStoreInvariants(parsed.requests, parsed.balances);
          return parsed;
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
      const changes: RequestEvent["changes"] = [];
      const lines = normalized.data.map((line, index) => {
        const before = previous.get(line.itemId);
        if (before === undefined) {
          return {
            id: `${match.id}-line-${match.lines.length + index + 1}`,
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
        requests: state.requests.map((request) => (request.id === id ? updated : request)),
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
        reference: nextRequestReference(
          now().getUTCFullYear(),
          state.nextReferenceSeq,
        ),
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
    reset() {
      const fresh = createRequestFixture(now());
      commit(fresh);
      return cloneSnapshot(fresh);
    },
  };
}
