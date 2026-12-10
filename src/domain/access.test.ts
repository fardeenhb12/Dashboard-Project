import { describe, expect, test } from "vitest";
import {
  authorize,
  canPerform,
  DEMO_ROLES,
  isVisible,
  officeLevelForRole,
  type Actor,
  type DemoRole,
  type RequestAction,
} from "./access";
import type { StockRequest } from "./request";

const ALL_ROLES: DemoRole[] = [...DEMO_ROLES];

const DECIDERS: DemoRole[] = [
  "zone_approver",
  "zone_inv_manager",
  "admin_approver",
  "admin_inv_manager",
];

const EXPECTED_ACTIONS: Record<RequestAction, DemoRole[]> = {
  viewCatalog: ALL_ROLES,
  createBranchRequest: ["br_requester"],
  createReplenishmentRequest: ["zone_inv_manager"],
  editOwnDraft: ["br_requester", "zone_inv_manager"],
  submitOwnDraft: ["br_requester", "zone_inv_manager"],
  startReview: DECIDERS,
  decide: DECIDERS,
  approveBeyondAvailableStock: DECIDERS,
  cancelBeforeDispatch: ["br_requester", "zone_inv_manager", "admin_inv_manager"],
  prepareOrConfirmDispatch: ["zone_inv_manager", "admin_inv_manager"],
  confirmReceipt: ["br_receiver", "zone_inv_manager"],
  resolveDiscrepancy: ["br_receiver", "zone_inv_manager"],
  reserveOrReleaseStock: ["zone_inv_manager", "admin_inv_manager"],
  viewRequest: ALL_ROLES,
};

function actor(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "actor-branch-south-1-requester-1",
    name: "Requester One",
    role: "br_requester",
    officeId: "branch-south-1",
    approveBeyondAvailableStockAt: [],
    ...overrides,
  };
}

function request(overrides: Partial<StockRequest> = {}): StockRequest {
  return {
    id: "request-1",
    reference: "ST-REQ-2026-00001",
    kind: "branch",
    status: "Submitted",
    fromOfficeId: "branch-south-1",
    toOfficeId: "zone-south",
    createdBy: "actor-branch-south-1-requester-1",
    createdAt: "2026-12-01T08:00:00.000Z",
    submittedAt: "2026-12-01T08:00:00.000Z",
    reviewStartedAt: null,
    decidedAt: null,
    decidedBy: null,
    dispatchPreparedAt: null,
    dispatchedAt: null,
    receivedAt: null,
    receiptFinalizedAt: null,
    completedAt: null,
    cancelledAt: null,
    justification: "Monthly top-up",
    linkedRequestId: null,
    openDiscrepancyCount: 0,
    lines: [],
    events: [],
    version: 1,
    ...overrides,
  };
}

describe("permission matrix (§3)", () => {
  test.each(ALL_ROLES)("%s matches its row of the matrix", (role) => {
    for (const [action, roles] of Object.entries(EXPECTED_ACTIONS)) {
      expect(
        canPerform(role, action as RequestAction),
        `${role} -> ${action}`,
      ).toBe(roles.includes(role));
    }
  });

  test("auditors and the System Administrator cannot perform any write action", () => {
    const writeActions = (Object.keys(EXPECTED_ACTIONS) as RequestAction[]).filter(
      (action) => action !== "viewCatalog" && action !== "viewRequest",
    );
    for (const role of ["auditor", "sys_admin"] as DemoRole[]) {
      for (const action of writeActions) {
        expect(canPerform(role, action), `${role} -> ${action}`).toBe(false);
      }
    }
  });

  test("office level follows the role", () => {
    expect(officeLevelForRole("br_requester")).toBe("branch");
    expect(officeLevelForRole("br_receiver")).toBe("branch");
    expect(officeLevelForRole("zone_approver")).toBe("zone");
    expect(officeLevelForRole("zone_inv_manager")).toBe("zone");
    expect(officeLevelForRole("admin_approver")).toBe("admin");
    expect(officeLevelForRole("admin_inv_manager")).toBe("admin");
    expect(officeLevelForRole("auditor")).toBe("all");
    expect(officeLevelForRole("sys_admin")).toBe("all");
  });
});

describe("office scoping", () => {
  test("a branch user sees only their own branch's requests", () => {
    const own = request();
    const sibling = request({ id: "request-2", fromOfficeId: "branch-south-2" });

    expect(isVisible(actor(), own)).toBe(true);
    expect(isVisible(actor(), sibling)).toBe(false);
    expect(authorize(actor(), "viewRequest", sibling)).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  test("a zone user sees their zone and its branches, not another zone", () => {
    const zone = actor({ role: "zone_inv_manager", officeId: "zone-south" });
    const ownZone = request({ fromOfficeId: "zone-south", toOfficeId: "admin" });
    const childBranch = request();
    const otherZone = request({
      kind: "replenishment",
      fromOfficeId: "zone-north",
      toOfficeId: "admin",
    });

    expect(isVisible(zone, ownZone)).toBe(true);
    expect(isVisible(zone, childBranch)).toBe(true);
    expect(isVisible(zone, otherZone)).toBe(false);
  });

  test("admin, auditor, and System Administrator see everything", () => {
    const anywhere = request({ fromOfficeId: "branch-north-1", toOfficeId: "zone-north" });
    for (const role of ["admin_approver", "auditor", "sys_admin"] as DemoRole[]) {
      expect(isVisible(actor({ role, officeId: "admin" }), anywhere)).toBe(true);
    }
  });

  test("an invisible record returns not_found, never forbidden_role", () => {
    const approver = actor({ role: "zone_approver", officeId: "zone-north" });
    expect(authorize(approver, "startReview", request())).toEqual({
      ok: false,
      code: "not_found",
    });
  });
});

describe("decision direction and self-approval", () => {
  test("a zone approver decides a branch request incoming to their zone", () => {
    const approver = actor({ role: "zone_approver", officeId: "zone-south" });
    const incoming = request({ createdBy: "someone-else" });
    expect(authorize(approver, "decide", incoming)).toEqual({ ok: true });
  });

  test("a zone inventory manager cannot decide a colleague's outgoing replenishment", () => {
    const manager = actor({ role: "zone_inv_manager", officeId: "zone-south" });
    const outgoing = request({
      kind: "replenishment",
      fromOfficeId: "zone-south",
      toOfficeId: "admin",
      createdBy: "someone-else",
    });
    expect(isVisible(manager, outgoing)).toBe(true);
    expect(authorize(manager, "decide", outgoing)).toEqual({
      ok: false,
      code: "forbidden_role",
    });
  });

  test("the scoped admin deciding role decides a replenishment incoming to Admin", () => {
    const approver = actor({ role: "admin_approver", officeId: "admin" });
    const replenishment = request({
      kind: "replenishment",
      fromOfficeId: "zone-south",
      toOfficeId: "admin",
      createdBy: "someone-else",
    });
    expect(authorize(approver, "decide", replenishment)).toEqual({ ok: true });
  });

  test("a branch request cannot be decided by an admin approver", () => {
    const approver = actor({ role: "admin_approver", officeId: "admin" });
    expect(authorize(approver, "decide", request({ createdBy: "someone-else" }))).toEqual({
      ok: false,
      code: "forbidden_role",
    });
  });

  test("no role can decide its own request", () => {
    const approver = actor({ role: "zone_approver", officeId: "zone-south" });
    const own = request({ createdBy: approver.id });
    for (const action of ["startReview", "decide", "approveBeyondAvailableStock"] as RequestAction[]) {
      expect(authorize(approver, action, own), action).toEqual({
        ok: false,
        code: "self_approval",
      });
    }
  });

  test("wrong role is refused before the self-approval check", () => {
    const requester = actor();
    const own = request({ createdBy: requester.id });
    expect(authorize(requester, "decide", own)).toEqual({
      ok: false,
      code: "forbidden_role",
    });
  });
});

describe("approveBeyondAvailableStock grant", () => {
  const branchToSouth = { createdBy: "someone-else" };

  test("is ungranted by default", () => {
    const approver = actor({ role: "zone_approver", officeId: "zone-south" });
    expect(authorize(approver, "approveBeyondAvailableStock", request(branchToSouth))).toEqual(
      { ok: false, code: "forbidden_role" },
    );
  });

  test("accepts a grant at the fulfilling office only", () => {
    const granted = actor({
      role: "zone_approver",
      officeId: "zone-south",
      approveBeyondAvailableStockAt: ["zone-south"],
    });
    const elsewhere = actor({
      role: "zone_approver",
      officeId: "zone-south",
      approveBeyondAvailableStockAt: ["zone-north"],
    });

    expect(authorize(granted, "approveBeyondAvailableStock", request(branchToSouth))).toEqual({
      ok: true,
    });
    expect(
      authorize(elsewhere, "approveBeyondAvailableStock", request(branchToSouth)),
    ).toEqual({ ok: false, code: "forbidden_role" });
  });

  test("a grant never overrides self-approval or role", () => {
    const approver = actor({
      role: "zone_approver",
      officeId: "zone-south",
      approveBeyondAvailableStockAt: ["zone-south"],
    });
    expect(
      authorize(
        approver,
        "approveBeyondAvailableStock",
        request({ createdBy: approver.id }),
      ),
    ).toEqual({ ok: false, code: "self_approval" });

    const sysAdmin = actor({
      role: "sys_admin",
      officeId: "admin",
      approveBeyondAvailableStockAt: ["zone-south"],
    });
    expect(
      authorize(sysAdmin, "approveBeyondAvailableStock", request(branchToSouth)),
    ).toEqual({ ok: false, code: "forbidden_role" });
  });
});

describe("draft ownership and receiving authority", () => {
  test("only the creator edits or submits a draft", () => {
    const requester = actor();
    const other = actor({ id: "other-requester" });
    expect(authorize(requester, "submitOwnDraft", request({ status: "Draft" }))).toEqual({
      ok: true,
    });
    expect(authorize(other, "submitOwnDraft", request({ status: "Draft" }))).toEqual({
      ok: false,
      code: "forbidden_role",
    });
  });

  test("receipt needs the receiving office and the receiving role", () => {
    const receiver = actor({ role: "br_receiver", officeId: "branch-south-1" });
    const zoneApprover = actor({ role: "zone_approver", officeId: "zone-south" });
    const dispatched = request({
      status: "Dispatched",
      dispatchedAt: "2026-12-02T08:00:00.000Z",
    });

    expect(authorize(receiver, "confirmReceipt", dispatched)).toEqual({ ok: true });
    expect(authorize(zoneApprover, "confirmReceipt", dispatched)).toEqual({
      ok: false,
      code: "forbidden_role",
    });

    const senderBranch = actor({ role: "br_receiver", officeId: "branch-south-2" });
    expect(authorize(senderBranch, "confirmReceipt", dispatched)).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  test("a zone inventory manager receives replenishment at their own zone", () => {
    const manager = actor({ role: "zone_inv_manager", officeId: "zone-south" });
    const replenishment = request({
      kind: "replenishment",
      fromOfficeId: "zone-south",
      toOfficeId: "admin",
      createdBy: "someone-else",
      status: "Dispatched",
      dispatchedAt: "2026-12-02T08:00:00.000Z",
    });
    expect(authorize(manager, "confirmReceipt", replenishment)).toEqual({ ok: true });

    const branchReceiver = actor({ role: "br_receiver", officeId: "branch-south-1" });
    expect(authorize(branchReceiver, "confirmReceipt", replenishment)).toEqual({
      ok: false,
      code: "not_found",
    });
  });
});

describe("dispatch, reservation, and cancellation direction", () => {
  test("dispatch and reservation belong to the fulfilling office", () => {
    const southManager = actor({ role: "zone_inv_manager", officeId: "zone-south" });
    const northManager = actor({ role: "zone_inv_manager", officeId: "zone-north" });
    const approved = request({ status: "Approved", decidedAt: "2026-12-02T08:00:00.000Z" });

    for (const action of [
      "prepareOrConfirmDispatch",
      "reserveOrReleaseStock",
    ] as RequestAction[]) {
      expect(authorize(southManager, action, approved), action).toEqual({ ok: true });
      expect(authorize(northManager, action, approved), action).toEqual({
        ok: false,
        code: "not_found",
      });
    }
  });

  test("the requester cancels their own request, an incoming office cancels too", () => {
    const requester = actor();
    const colleague = actor({ id: "colleague" });
    const own = request({ createdBy: requester.id });

    expect(authorize(requester, "cancelBeforeDispatch", own)).toEqual({ ok: true });
    expect(authorize(colleague, "cancelBeforeDispatch", own)).toEqual({
      ok: false,
      code: "forbidden_role",
    });

    const manager = actor({ role: "zone_inv_manager", officeId: "zone-south" });
    expect(authorize(manager, "cancelBeforeDispatch", own)).toEqual({ ok: true });
  });
});

describe("catalog and request viewing", () => {
  test("every role can view the catalog", () => {
    for (const role of ALL_ROLES) {
      expect(authorize(actor({ role }), "viewCatalog")).toEqual({ ok: true });
    }
  });

  test("viewing a visible request needs no other capability", () => {
    expect(authorize(actor(), "viewRequest", request())).toEqual({ ok: true });
  });
});
