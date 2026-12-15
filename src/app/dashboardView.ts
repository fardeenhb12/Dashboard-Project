import type { IndicatorId } from "../domain/dashboard";
import type { DashboardFilters } from "./dashboardFilters";
import type { DashboardRoute } from "./location";

export const INDICATOR_LABELS: Record<IndicatorId, string> = {
  totalItems: "Total items",
  availableStock: "Available stock",
  lowStock: "Low stock",
  pendingRequests: "Pending requests",
  approvedRequests: "Approved requests",
  dispatchedRequests: "Dispatched requests",
  outstandingDeliveries: "Outstanding deliveries",
};

function buildHref(
  route: DashboardRoute,
  filters: DashboardFilters,
  extra: Record<string, string> = {},
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(extra)) {
    params.set(key, value);
  }
  params.set("zone", filters.zone);
  params.set("range", filters.range);
  if (filters.range === "custom") {
    params.set("from", filters.from);
    params.set("to", filters.to);
  }
  return `${route}?${params.toString()}`;
}

export function lowStockHref(filters: DashboardFilters, itemId?: string): string {
  return buildHref(
    "/inventory",
    filters,
    itemId ? { status: "low", item: itemId } : { status: "low" },
  );
}

export function pendingRequestHref(filters: DashboardFilters, reference: string): string {
  return buildHref("/requests", filters, { status: "pending", q: reference });
}

export function ledgerHref(filters: DashboardFilters): string {
  return buildHref("/ledger", filters);
}

export function ledgerItemHref(filters: DashboardFilters, itemId: string): string {
  return buildHref("/ledger", filters, { item: itemId });
}

export function indicatorHref(id: IndicatorId, filters: DashboardFilters): string {
  switch (id) {
    case "totalItems":
    case "availableStock":
      return buildHref("/inventory", filters);
    case "lowStock":
      return lowStockHref(filters);
    case "pendingRequests":
      return buildHref("/requests", filters, { status: "pending" });
    case "approvedRequests":
      return buildHref("/requests", filters, { status: "approved" });
    case "dispatchedRequests":
      return buildHref("/transfers", filters, { status: "dispatched" });
    case "outstandingDeliveries":
      return buildHref("/transfers", filters, { status: "outstanding" });
  }
}

export function filteredRangeLabel(filters: DashboardFilters): string {
  if (filters.range === "custom" && filters.from && filters.to) {
    return `${filters.from} to ${filters.to}`;
  }
  return `Last ${filters.range} days`;
}
