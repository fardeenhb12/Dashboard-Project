import {
  authorize,
  isVisible,
  type AccessDecision,
  type Actor,
  type RequestAction,
} from "../domain/access";
import {
  assertStoreInvariants,
  type OfficeStockBalance,
  type RequestStoreSnapshot,
  type StockRequest,
} from "../domain/request";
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
  reset(): RequestStoreSnapshot;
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
    reset() {
      const fresh = createRequestFixture(now());
      commit(fresh);
      return cloneSnapshot(fresh);
    },
  };
}
