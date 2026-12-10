// In-app notices for the six transitions in docs/specs/request-workflow.md §10.
// Derived from the append-only event list, so a notice cannot outlive its event.

import type { Actor } from "./access";
import { isVisible, officeLevelForRole } from "./access";
import type { RequestEvent, StockRequest } from "./request";

export interface RequestNotification {
  id: string;
  requestId: string;
  reference: string;
  officeId: string;
  at: string;
  title: string;
}

const TITLES: Partial<Record<RequestEvent["action"], string>> = {
  submitted: "Request submitted",
  decided: "Decision recorded",
  amended: "Request amended",
  cancelled: "Request cancelled",
  dispatch_confirmed: "Request dispatched",
  receipt_confirmed: "Receipt recorded",
  discrepancy_recorded: "Discrepancy reported",
};

/** Which office hears about the event. */
function targetOffice(
  action: RequestEvent["action"],
  request: StockRequest,
): string | null {
  switch (action) {
    case "submitted":
      return request.toOfficeId;
    case "decided":
    case "amended":
    case "cancelled":
    case "dispatch_confirmed":
      return request.fromOfficeId;
    case "receipt_confirmed":
    case "discrepancy_recorded":
      return request.toOfficeId;
    default:
      return null;
  }
}

export function notificationsFor(
  actor: Actor,
  requests: StockRequest[],
): RequestNotification[] {
  const level = officeLevelForRole(actor.role);
  const notices: RequestNotification[] = [];

  for (const request of requests) {
    if (!isVisible(actor, request)) continue;
    for (const event of request.events) {
      const title = TITLES[event.action];
      const officeId = targetOffice(event.action, request);
      if (title === undefined || officeId === null) continue;
      if (level !== "all" && level !== "admin" && officeId !== actor.officeId) continue;
      notices.push({
        id: event.id,
        requestId: request.id,
        reference: request.reference || "Draft",
        officeId,
        at: event.at,
        title,
      });
    }
  }

  return notices.sort((left, right) => right.at.localeCompare(left.at));
}
