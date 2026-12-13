import type { IndicatorId } from "../domain/dashboard";
import type { OfficeContext } from "../domain/officeDashboard";
import { resolveOfficeContext } from "../data/offices";
import { readPolicySettings } from "../data/settingsStore";
import type { DashboardFilters } from "./dashboardFilters";
import type { DashboardRoute } from "./listRoutes";

/** The URL wins per view; otherwise the Q-01 setting decides the default. */
export function stockTrackingFromParams(params: URLSearchParams): boolean {
  const stock = params.get("stock");
  return stock === null ? readPolicySettings().branchStockTracking : stock === "on";
}

export function contextFromLocation(
  pathname: string,
  search: string,
): OfficeContext | null {
  const params = new URLSearchParams(search);
  const role =
    pathname === "/zone"
      ? "zone"
      : pathname === "/branch"
        ? "branch"
        : pathname === "/"
          ? null
          : params.get("role");
  if (role !== "zone" && role !== "branch") return null;
  return resolveOfficeContext(role, params.get("office"), stockTrackingFromParams(params));
}

function contextParams(
  context: OfficeContext,
  filters: DashboardFilters,
): URLSearchParams {
  const params = new URLSearchParams({ office: context.officeId, range: filters.range });
  if (filters.range === "custom") {
    params.set("from", filters.from);
    params.set("to", filters.to);
  }
  if (context.branchStockTracking) params.set("stock", "on");
  return params;
}

export function officeDashboardHref(
  context: OfficeContext,
  filters: DashboardFilters,
): string {
  return `/${context.role}?${contextParams(context, filters)}`;
}

export function officeHref(
  route: DashboardRoute,
  context: OfficeContext,
  filters: DashboardFilters,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams({
    role: context.role,
    ...Object.fromEntries(contextParams(context, filters)),
    ...extra,
  });
  return `${route}?${params}`;
}

export function officeIndicatorHref(
  id: IndicatorId,
  context: OfficeContext,
  filters: DashboardFilters,
): string {
  switch (id) {
    case "totalItems":
    case "availableStock":
      return officeHref("/inventory", context, filters);
    case "lowStock":
      return officeHref("/inventory", context, filters, { status: "low" });
    case "pendingRequests":
      return officeHref("/requests", context, filters, {
        direction: context.role === "zone" ? "incoming" : "outgoing",
        status: "pending",
      });
    case "approvedRequests":
      return officeHref("/requests", context, filters, {
        direction: context.role === "zone" ? "incoming" : "outgoing",
        status: "approved",
      });
    case "dispatchedRequests":
      return officeHref("/requests", context, filters, {
        direction: context.role === "zone" ? "incoming" : "outgoing",
        status: "dispatched",
      });
    case "outstandingDeliveries":
      return officeHref("/transfers", context, filters, {
        direction: "incoming",
        status: "outstanding",
      });
  }
}

export function officeIndicatorLabel(
  id: IndicatorId,
  context: OfficeContext,
): string | undefined {
  if (id === "outstandingDeliveries") return "Overdue incoming deliveries";
  const labels = {
    pendingRequests: ["Pending branch requests", "My pending requests"],
    approvedRequests: ["Approved branch requests", "My approved requests"],
    dispatchedRequests: ["Dispatched branch requests", "My dispatched requests"],
  };
  return id in labels
    ? labels[id as keyof typeof labels][context.role === "zone" ? 0 : 1]
    : undefined;
}
