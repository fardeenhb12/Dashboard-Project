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

function actor(overrides: Partial<Actor>): Actor {
  return {
    id: "actor-1",
    name: "Actor One",
    role: "br_requester",
    officeId: "branch-north-1",
    approveBeyondAvailableStockAt: [],
    ...overrides,
  };
}

function createStore() {
  return createRequestStore({ now: () => NOW, storage: createMemoryStorage() });
}

describe("repository-boundary access", () => {
  test("an out-of-office record is invisible and reads as not_found", () => {
    const store = createStore();
    const requester = actor({});
    const southRequest = store
      .listRequests()
      .find((request) => request.fromOfficeId === "branch-south-1");
    expect(southRequest).toBeDefined();

    expect(store.getVisibleRequest(requester, southRequest!.id)).toBeNull();
    expect(store.check(requester, "viewRequest", southRequest!.id)).toEqual({
      ok: false,
      code: "not_found",
    });
    expect(store.check(requester, "viewRequest", "no-such-request")).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  test("listVisibleRequests filters to the actor's scope", () => {
    const store = createStore();
    const zoneAll = store.listVisibleRequests(
      actor({ role: "zone_approver", officeId: "zone-north" }),
    );
    expect(zoneAll.length).toBeGreaterThan(0);
    expect(
      zoneAll.every(
        (request) =>
          request.fromOfficeId === "zone-north" ||
          request.toOfficeId === "zone-north" ||
          request.fromOfficeId.startsWith("branch-north-"),
      ),
    ).toBe(true);

    const branchOnly = store.listVisibleRequests(actor({}));
    expect(branchOnly.every((request) => request.fromOfficeId === "branch-north-1")).toBe(
      true,
    );
  });

  test("a visible record with the wrong decision direction returns forbidden_role", () => {
    const store = createStore();
    const zoneManager = actor({ role: "zone_inv_manager", officeId: "zone-north" });

    expect(store.check(zoneManager, "decide", "req-rep-approved")).toEqual({
      ok: false,
      code: "forbidden_role",
    });

    const adminApprover = actor({ role: "admin_approver", officeId: "admin" });
    expect(store.check(adminApprover, "decide", "req-rep-approved")).toEqual({ ok: true });
  });

  test("a request cannot be decided by its creator", () => {
    const store = createStore();
    const creator = actor({
      id: "user-bn1-req",
      role: "zone_approver",
      officeId: "zone-north",
    });
    const ownRequest = store
      .listRequests()
      .find(
        (request) =>
          request.createdBy === "user-bn1-req" && request.toOfficeId === "zone-north",
      );
    expect(ownRequest).toBeDefined();

    expect(store.check(creator, "decide", ownRequest!.id)).toEqual({
      ok: false,
      code: "self_approval",
    });
  });

  test("approveBeyondAvailableStock requires a grant at the fulfilling office", () => {
    const store = createStore();
    const requestId = "req-rep-approved";

    expect(
      store.check(
        actor({ role: "admin_approver", officeId: "admin" }),
        "approveBeyondAvailableStock",
        requestId,
      ),
    ).toEqual({ ok: false, code: "forbidden_role" });

    expect(
      store.check(
        actor({
          role: "admin_approver",
          officeId: "admin",
          approveBeyondAvailableStockAt: ["zone-south"],
        }),
        "approveBeyondAvailableStock",
        requestId,
      ),
    ).toEqual({ ok: false, code: "forbidden_role" });

    expect(
      store.check(
        actor({
          role: "admin_approver",
          officeId: "admin",
          approveBeyondAvailableStockAt: ["admin"],
        }),
        "approveBeyondAvailableStock",
        requestId,
      ),
    ).toEqual({ ok: true });
  });

  test("auditors and the System Administrator can read but not write", () => {
    const store = createStore();
    const branchRequest = store
      .listRequests()
      .find((request) => request.kind === "branch");

    for (const role of ["auditor", "sys_admin"] as const) {
      const reader = actor({ role, officeId: "admin" });
      expect(store.getVisibleRequest(reader, branchRequest!.id)).not.toBeNull();
      expect(store.check(reader, "viewRequest", branchRequest!.id)).toEqual({ ok: true });
      expect(store.check(reader, "decide", branchRequest!.id)).toEqual({
        ok: false,
        code: "forbidden_role",
      });
      expect(store.check(reader, "createBranchRequest")).toEqual({
        ok: false,
        code: "forbidden_role",
      });
    }
  });

  test("receipt authority follows the receiving office", () => {
    const store = createStore();
    const received = store.listRequests().find((request) => request.status === "Dispatched");
    expect(received).toBeDefined();

    const receiver = actor({
      role: "br_receiver",
      officeId: received!.fromOfficeId,
    });
    expect(store.check(receiver, "confirmReceipt", received!.id)).toEqual({ ok: true });

    const sibling = actor({ role: "br_receiver", officeId: "branch-south-2" });
    expect(store.check(sibling, "confirmReceipt", received!.id)).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  test("catalog viewing needs no record", () => {
    const store = createStore();
    expect(store.check(actor({}), "viewCatalog")).toEqual({ ok: true });
  });
});
