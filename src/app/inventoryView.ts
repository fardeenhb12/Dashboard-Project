import type { OfficeContext } from "../domain/officeDashboard";
import { filtersToSearch, isDefaultFilters, parseFilters } from "./dashboardFilters";
import { contextFromLocation, officeDashboardHref } from "./officeView";

export interface InventoryView {
  context: OfficeContext | null;
  search: string;
  lowStockOnly: boolean;
}

export function parseInventoryView(search: string): InventoryView {
  const params = new URLSearchParams(search);
  return {
    context: contextFromLocation("/inventory", search),
    search: (params.get("q") ?? "").trim(),
    lowStockOnly: params.get("status") === "low",
  };
}

export function inventoryHref(
  currentSearch: string,
  patch: { q?: string; lowStockOnly?: boolean },
): string {
  const params = new URLSearchParams(currentSearch);
  if (patch.q !== undefined) {
    const q = patch.q.trim();
    if (q === "") params.delete("q");
    else params.set("q", q);
  }
  if (patch.lowStockOnly !== undefined) {
    if (patch.lowStockOnly) params.set("status", "low");
    else params.delete("status");
  }
  const query = params.toString();
  return query === "" ? "/inventory" : `/inventory?${query}`;
}

export function inventoryBackHref(context: OfficeContext | null, search: string): string {
  const filters = parseFilters(search);
  if (context !== null) return officeDashboardHref(context, filters);
  return isDefaultFilters(filters) ? "/" : `/${filtersToSearch(filters)}`;
}
