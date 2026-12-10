import { describe, expect, test } from "vitest";
import { assertStoreInvariants, type RequestStatus } from "../domain/request";
import { createRequestFixture } from "./requestFixture";
import { createRequestStore, type StorageLike } from "./requestStore";

const NOW = new Date("2026-12-10T06:00:00.000Z");

const ALL_STATUSES: RequestStatus[] = [
  "Draft",
  "Submitted",
  "Under Review",
  "Approved",
  "Partially Approved",
  "Rejected",
  "Awaiting Stock",
  "Ready for Dispatch",
  "Dispatched",
  "Partially Received",
  "Received",
  "Completed",
  "Cancelled",
];

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.get(key) ?? null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

describe("requestFixture & requestStore", () => {
  test("fixture covers all 13 statuses, both request kinds, and satisfies every invariant", () => {
    const fixture = createRequestFixture(NOW);

    const present = new Set(fixture.requests.map((request) => request.status));
    for (const status of ALL_STATUSES) {
      expect(present, `missing status ${status}`).toContain(status);
    }

    expect(fixture.requests.some((request) => request.kind === "branch")).toBe(true);
    expect(fixture.requests.some((request) => request.kind === "replenishment")).toBe(
      true,
    );

    expect(() => assertStoreInvariants(fixture.requests, fixture.balances)).not.toThrow();
  });

  test("store persists snapshots in storage across reload and resets to fixtures", () => {
    const storage = createMemoryStorage();
    const store1 = createRequestStore({ now: () => NOW, storage });
    const initialCount = store1.listRequests().length;
    expect(initialCount).toBeGreaterThanOrEqual(13);

    const draft = store1.getRequest("req-draft");
    expect(draft?.status).toBe("Draft");

    // Simulate a state mutation persisted in storage and loaded by a new store instance
    const snapshot = store1.getSnapshot();
    const modified = {
      ...snapshot,
      requests: snapshot.requests.filter((request) => request.id !== "req-draft"),
    };
    store1.replaceSnapshot(modified);

    const store2 = createRequestStore({ now: () => NOW, storage });
    expect(store2.listRequests()).toHaveLength(initialCount - 1);
    expect(store2.getRequest("req-draft")).toBeNull();

    store2.reset();
    expect(store2.listRequests()).toHaveLength(initialCount);
    expect(store2.getRequest("req-draft")?.status).toBe("Draft");
  });

  test("store ignores corrupted JSON in storage and falls back to clean fixtures", () => {
    const storage = createMemoryStorage();
    storage.setItem("stationery.requestStore.v1", "{not valid json");

    const store = createRequestStore({ now: () => NOW, storage });
    expect(store.listRequests().length).toBeGreaterThanOrEqual(13);
    expect(() =>
      assertStoreInvariants(store.listRequests(), store.listBalances()),
    ).not.toThrow();
  });
});
