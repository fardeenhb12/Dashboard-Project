// Demo actor and permission model from docs/specs/request-workflow.md §3.
// Guards live here so every repository command can share one check; the demo
// has no authentication, so an Actor is chosen in the UI, not authenticated.

import { OFFICES } from "../data/offices";
import type { CommandError, StockRequest } from "./request";

export type DemoRole =
  | "br_requester"
  | "br_receiver"
  | "zone_approver"
  | "zone_inv_manager"
  | "admin_approver"
  | "admin_inv_manager"
  | "auditor"
  | "sys_admin";

/** Matrix column order, from §3. */
export const DEMO_ROLES: readonly DemoRole[] = [
  "br_requester",
  "br_receiver",
  "zone_approver",
  "zone_inv_manager",
  "admin_approver",
  "admin_inv_manager",
  "auditor",
  "sys_admin",
];

export type OfficeLevel = "branch" | "zone" | "admin" | "all";

export function officeLevelForRole(role: DemoRole): OfficeLevel {
  if (role === "auditor" || role === "sys_admin") return "all";
  if (role === "br_requester" || role === "br_receiver") return "branch";
  if (role === "zone_approver" || role === "zone_inv_manager") return "zone";
  return "admin";
}

export interface Actor {
  id: string;
  name: string;
  role: DemoRole;
  /** Branch id, zone id, or "admin". Global roles keep "admin" as their home. */
  officeId: string;
  /** Fulfilling offices where approveBeyondAvailableStock is granted. Empty by default. */
  approveBeyondAvailableStockAt: string[];
}

export type RequestAction =
  | "viewCatalog"
  | "createBranchRequest"
  | "createReplenishmentRequest"
  | "editOwnDraft"
  | "submitOwnDraft"
  | "startReview"
  | "decide"
  | "approveBeyondAvailableStock"
  | "cancelBeforeDispatch"
  | "prepareOrConfirmDispatch"
  | "confirmReceipt"
  | "resolveDiscrepancy"
  | "reserveOrReleaseStock"
  | "viewRequest";

const DECIDING_ROLES: readonly DemoRole[] = [
  "zone_approver",
  "zone_inv_manager",
  "admin_approver",
  "admin_inv_manager",
];

const MATRIX: Record<RequestAction, readonly DemoRole[]> = {
  viewCatalog: DEMO_ROLES,
  createBranchRequest: ["br_requester"],
  createReplenishmentRequest: ["zone_inv_manager"],
  editOwnDraft: ["br_requester", "zone_inv_manager"],
  submitOwnDraft: ["br_requester", "zone_inv_manager"],
  startReview: DECIDING_ROLES,
  decide: DECIDING_ROLES,
  approveBeyondAvailableStock: DECIDING_ROLES,
  cancelBeforeDispatch: ["br_requester", "zone_inv_manager", "admin_inv_manager"],
  prepareOrConfirmDispatch: ["zone_inv_manager", "admin_inv_manager"],
  confirmReceipt: ["br_receiver", "zone_inv_manager"],
  resolveDiscrepancy: ["br_receiver", "zone_inv_manager"],
  reserveOrReleaseStock: ["zone_inv_manager", "admin_inv_manager"],
  viewRequest: DEMO_ROLES,
};

export function canPerform(role: DemoRole, action: RequestAction): boolean {
  return MATRIX[action].includes(role);
}

export type AccessDecision = { ok: true } | { ok: false; code: CommandError };

const ALLOW: AccessDecision = { ok: true };

function deny(code: CommandError): AccessDecision {
  return { ok: false, code };
}

/**
 * Office scope from §3. A record outside the actor's office returns not-found,
 * so ids cannot be probed for existence.
 */
export function isVisible(actor: Actor, request: StockRequest): boolean {
  const level = officeLevelForRole(actor.role);
  if (level === "all" || level === "admin") return true;
  if (
    request.fromOfficeId === actor.officeId ||
    request.toOfficeId === actor.officeId
  ) {
    return true;
  }
  if (level === "branch") return false;
  const parent = OFFICES.find((office) => office.id === request.fromOfficeId)?.parentId;
  return parent === actor.officeId;
}

/** Decision scope: branch requests to a zone, replenishment requests to Admin. */
function inDecisionScope(actor: Actor, request: StockRequest): boolean {
  if (actor.officeId !== request.toOfficeId) return false;
  const level = officeLevelForRole(actor.role);
  if (level === "zone") return request.kind === "branch";
  if (level === "admin") return request.kind === "replenishment";
  return false;
}

function isReceivingActor(actor: Actor, request: StockRequest): boolean {
  if (actor.officeId !== request.fromOfficeId) return false;
  if (actor.role === "br_receiver") return request.kind === "branch";
  if (actor.role === "zone_inv_manager") return request.kind === "replenishment";
  return false;
}

function ownsDraft(actor: Actor, request: StockRequest): boolean {
  return request.createdBy === actor.id;
}

function canCancel(actor: Actor, request: StockRequest): boolean {
  switch (actor.role) {
    case "br_requester":
      return ownsDraft(actor, request);
    case "zone_inv_manager":
      return ownsDraft(actor, request) || request.toOfficeId === actor.officeId;
    case "admin_inv_manager":
      return request.toOfficeId === actor.officeId;
    default:
      return false;
  }
}

export function authorize(
  actor: Actor,
  action: RequestAction,
  request?: StockRequest,
): AccessDecision {
  if (!canPerform(actor.role, action)) return deny("forbidden_role");
  if (
    action === "viewCatalog" ||
    action === "createBranchRequest" ||
    action === "createReplenishmentRequest"
  ) {
    return ALLOW;
  }
  if (request === undefined) return deny("forbidden_role");
  if (!isVisible(actor, request)) return deny("not_found");

  if (
    action === "startReview" ||
    action === "decide" ||
    action === "approveBeyondAvailableStock"
  ) {
    if (!inDecisionScope(actor, request)) return deny("forbidden_role");
    if (request.createdBy === actor.id) return deny("self_approval");
    if (
      action === "approveBeyondAvailableStock" &&
      !actor.approveBeyondAvailableStockAt.includes(request.toOfficeId)
    ) {
      return deny("forbidden_role");
    }
    return ALLOW;
  }

  if (action === "editOwnDraft" || action === "submitOwnDraft") {
    return ownsDraft(actor, request) ? ALLOW : deny("forbidden_role");
  }

  if (action === "cancelBeforeDispatch") {
    return canCancel(actor, request) ? ALLOW : deny("forbidden_role");
  }

  if (action === "prepareOrConfirmDispatch" || action === "reserveOrReleaseStock") {
    return request.toOfficeId === actor.officeId ? ALLOW : deny("forbidden_role");
  }

  if (action === "confirmReceipt" || action === "resolveDiscrepancy") {
    return isReceivingActor(actor, request) ? ALLOW : deny("forbidden_role");
  }

  return ALLOW;
}
