import type {
  InventoryFixture,
  InventoryRepository,
  InventoryRow,
  InventorySnapshot,
} from "../domain/inventory";
import { createDashboardFixture } from "./dashboardFixture";
import { createOfficeFixture } from "./officeFixture";
import { officeName } from "./offices";

export interface MockInventoryOptions {
  now?: Date;
  fixture?: InventoryFixture;
}

const CENTRAL_ID = "admin";
const CENTRAL_LABEL = "Central warehouse";

const byName = (a: InventoryRow, b: InventoryRow): number =>
  a.name.localeCompare(b.name) || a.sku.localeCompare(b.sku);

// Matches the dashboard attention rail: zero stock, then largest shortfall.
const bySeverity = (a: InventoryRow, b: InventoryRow): number =>
  Number(b.available === 0) - Number(a.available === 0) ||
  b.reorderLevel - b.available - (a.reorderLevel - a.available) ||
  a.name.localeCompare(b.name) ||
  a.sku.localeCompare(b.sku);

const isLow = (row: InventoryRow): boolean => row.available <= row.reorderLevel;

function snapshot(
  owned: InventoryRow[],
  scopeLabel: string,
  roleLabel: string,
  now: Date,
  search: string,
  lowStockOnly: boolean,
): InventorySnapshot {
  const term = search.trim().toLowerCase();
  const matches = owned.filter(
    (row) =>
      term === "" ||
      row.name.toLowerCase().includes(term) ||
      row.sku.toLowerCase().includes(term),
  );
  const rows = (lowStockOnly ? matches.filter(isLow) : matches).sort(
    lowStockOnly ? bySeverity : byName,
  );

  return {
    scopeLabel,
    roleLabel,
    generatedAt: now.toISOString(),
    rows,
    totalCount: owned.length,
    lowStockCount: owned.filter(isLow).length,
    stockHidden: false,
  };
}

export function createMockInventoryRepository(
  options: MockInventoryOptions = {},
): InventoryRepository {
  return {
    async getInventory(query) {
      const now = options.now ?? new Date();
      const fixture = options.fixture ?? {
        admin: createDashboardFixture(now).items,
        office: createOfficeFixture(now).items,
      };
      const { scope } = query;

      if (scope.kind === "office") {
        const { context } = scope;
        const scopeLabel = officeName(context.officeId);
        const roleLabel = context.role === "zone" ? "Zone" : "Branch";

        if (context.role === "branch" && !context.branchStockTracking) {
          return {
            scopeLabel,
            roleLabel,
            generatedAt: now.toISOString(),
            rows: [],
            totalCount: 0,
            lowStockCount: 0,
            stockHidden: true,
          };
        }

        const owned = fixture.office
          .filter((row) => row.officeId === context.officeId)
          .map((row) => ({ ...row, officeName: scopeLabel }));

        return snapshot(
          owned,
          scopeLabel,
          roleLabel,
          now,
          query.search,
          query.lowStockOnly,
        );
      }

      const owned = fixture.admin.map((row) => ({
        ...row,
        officeId: CENTRAL_ID,
        officeName: CENTRAL_LABEL,
      }));

      return snapshot(
        owned,
        CENTRAL_LABEL,
        "Admin",
        now,
        query.search,
        query.lowStockOnly,
      );
    },
  };
}
