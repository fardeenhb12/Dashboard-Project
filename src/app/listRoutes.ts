import type { DashboardRoute } from "./location";

export type { DashboardRoute };

export const LIST_ROUTES: Record<DashboardRoute, { title: string; description: string }> =
  {
    "/inventory": {
      title: "Inventory",
      description: "Central catalog stock balances and reorder levels.",
    },
    "/requests": {
      title: "Requests",
      description: "Zone replenishment requests by approval status.",
    },
    "/transfers": {
      title: "Transfers",
      description: "Dispatched transfers and delivery tracking.",
    },
    "/ledger": {
      title: "Stock ledger",
      description: "Append-only record of stationery stock movements.",
    },
  };

export function isListRoute(pathname: string): pathname is DashboardRoute {
  return Object.prototype.hasOwnProperty.call(LIST_ROUTES, pathname);
}
