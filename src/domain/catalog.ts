// Catalog item from BRD FR-06/FR-07. Availability stays in office balances;
// this is the definition an administrator maintains.

import type { ItemCategory } from "./item";

export interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  category: ItemCategory;
  description: string;
  unit: string;
  packSize: number | null;
  minLevel: number;
  reorderLevel: number;
  maxLevel: number | null;
  active: boolean;
}

export type CatalogInput = Omit<CatalogItem, "id" | "active">;

export type CatalogError =
  | "sku_required"
  | "sku_taken"
  | "name_required"
  | "unit_required"
  | "level_invalid";

export type CatalogResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: CatalogError };
