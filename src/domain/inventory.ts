import type { ItemRow } from "./dashboard";
import type { OfficeContext, OfficeItem } from "./officeDashboard";

// Read model for the stationery catalog. A scope is either the central
// warehouse (Admin) or one resolved office. Screens never import fixtures.
export type InventoryScope =
  { kind: "admin" } | { kind: "office"; context: OfficeContext };

export interface InventoryQuery {
  scope: InventoryScope;
  search: string;
  lowStockOnly: boolean;
}

export interface InventoryRow extends ItemRow {
  officeId: string;
  officeName: string;
}

export interface InventorySnapshot {
  scopeLabel: string;
  roleLabel: string;
  generatedAt: string;
  rows: InventoryRow[];
  totalCount: number;
  lowStockCount: number;
  stockHidden: boolean;
}

export interface InventoryFixture {
  admin: ItemRow[];
  office: OfficeItem[];
}

export interface InventoryRepository {
  getInventory(query: InventoryQuery): Promise<InventorySnapshot>;
}
