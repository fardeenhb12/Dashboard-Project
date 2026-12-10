import { describe, expect, test } from "vitest";
import { createMockInventoryRepository } from "./inventoryRepository";
import type { InventoryFixture, InventoryScope } from "../domain/inventory";

const NOW = new Date("2026-12-09T12:00:00Z");
const repository = createMockInventoryRepository({ now: NOW });

const admin: InventoryScope = { kind: "admin" };
const zoneNorth: InventoryScope = {
  kind: "office",
  context: { role: "zone", officeId: "zone-north", branchStockTracking: false },
};
const branchNorthOne: InventoryScope = {
  kind: "office",
  context: { role: "branch", officeId: "branch-north-1", branchStockTracking: false },
};
const branchNorthOneWithStock: InventoryScope = {
  kind: "office",
  context: { role: "branch", officeId: "branch-north-1", branchStockTracking: true },
};

function query(scope: InventoryScope, search = "", lowStockOnly = false) {
  return repository.getInventory({ scope, search, lowStockOnly });
}

describe("inventory repository", () => {
  test("admin shows the central catalog and central-only labels", async () => {
    const snapshot = await query(admin);

    expect(snapshot.scopeLabel).toBe("Central warehouse");
    expect(snapshot.roleLabel).toBe("Admin");
    expect(snapshot.stockHidden).toBe(false);
    expect(snapshot.totalCount).toBe(8);
    expect(snapshot.lowStockCount).toBe(6);
    expect(snapshot.rows.map((row) => row.name)).toEqual([
      "A4 Paper",
      "Ballpoint Pens",
      "Binder Clips",
      "Glue Stick",
      "Notebook",
      "Stapler",
      "Tape",
      "Whiteboard Markers",
    ]);
    expect(snapshot.rows.every((row) => row.officeId === "admin")).toBe(true);
    expect(snapshot.generatedAt).toBe(NOW.toISOString());
  });

  test("a zone returns only its own rows", async () => {
    const snapshot = await query(zoneNorth);

    expect(snapshot.scopeLabel).toBe("North Zone");
    expect(snapshot.roleLabel).toBe("Zone");
    expect(snapshot.totalCount).toBe(3);
    expect(snapshot.lowStockCount).toBe(2);
    expect(snapshot.rows.map((row) => row.id)).toEqual([
      "zone-north-paper",
      "zone-north-pens",
      "zone-north-toner",
    ]);
    expect(snapshot.rows.every((row) => row.officeId === "zone-north")).toBe(true);
  });

  test("a branch with stock tracking off hides every balance", async () => {
    const snapshot = await query(branchNorthOne);

    expect(snapshot.scopeLabel).toBe("North Branch 1");
    expect(snapshot.roleLabel).toBe("Branch");
    expect(snapshot.stockHidden).toBe(true);
    expect(snapshot.rows).toEqual([]);
    expect(snapshot.totalCount).toBe(0);
    expect(snapshot.lowStockCount).toBe(0);
  });

  test("a branch with stock tracking on returns only its own balances", async () => {
    const snapshot = await query(branchNorthOneWithStock);

    expect(snapshot.stockHidden).toBe(false);
    expect(snapshot.totalCount).toBe(3);
    expect(snapshot.rows.map((row) => row.id)).toEqual([
      "branch-north-1-paper",
      "branch-north-1-pens",
      "branch-north-1-toner",
    ]);
    expect(snapshot.rows.every((row) => row.officeId === "branch-north-1")).toBe(true);
  });

  test("search matches SKU and name case-insensitively", async () => {
    const bySku = await query(zoneNorth, "TONER");
    expect(bySku.rows.map((row) => row.name)).toEqual(["Printer toner"]);

    const byName = await query(zoneNorth, "  paper  ");
    expect(byName.rows.map((row) => row.name)).toEqual(["A4 paper"]);
  });

  test("low-stock filtering includes the reorder level and sorts by severity", async () => {
    const snapshot = await query(admin, "", true);

    expect(snapshot.rows).toHaveLength(6);
    expect(snapshot.rows.map((row) => row.name)).toEqual([
      "Stapler",
      "A4 Paper",
      "Whiteboard Markers",
      "Glue Stick",
      "Binder Clips",
      "Notebook",
    ]);
    expect(
      snapshot.rows.some(
        (row) => row.name === "Notebook" && row.available === row.reorderLevel,
      ),
    ).toBe(true);
  });

  test("counts describe the scope before search and filter narrow the rows", async () => {
    const snapshot = await query(zoneNorth, "paper", true);

    expect(snapshot.rows).toEqual([]);
    expect(snapshot.totalCount).toBe(3);
    expect(snapshot.lowStockCount).toBe(2);
  });

  test("office rows never leak across zones or sibling branches", async () => {
    const fixture: InventoryFixture = {
      admin: [
        {
          id: "central-1",
          sku: "CENTRAL",
          name: "Central only",
        category: "Other",
          available: 9,
          reorderLevel: 1,
          unit: "each",
        },
      ],
      office: [
        {
          id: "north-row",
          officeId: "zone-north",
          sku: "NORTH",
          name: "North only",
        category: "Other",
          available: 4,
          reorderLevel: 1,
          unit: "each",
        },
        {
          id: "south-row",
          officeId: "zone-south",
          sku: "SOUTH",
          name: "South only",
        category: "Other",
          available: 4,
          reorderLevel: 1,
          unit: "each",
        },
        {
          id: "south-branch-row",
          officeId: "branch-south-1",
          sku: "SIBLING",
          name: "Sibling only",
        category: "Other",
          available: 4,
          reorderLevel: 1,
          unit: "each",
        },
      ],
    };
    const isolated = createMockInventoryRepository({ now: NOW, fixture });

    const north = await isolated.getInventory({
      scope: zoneNorth,
      search: "",
      lowStockOnly: false,
    });
    expect(north.rows.map((row) => row.id)).toEqual(["north-row"]);

    const south = await isolated.getInventory({
      scope: {
        kind: "office",
        context: { role: "zone", officeId: "zone-south", branchStockTracking: false },
      },
      search: "",
      lowStockOnly: false,
    });
    expect(south.rows.map((row) => row.id)).toEqual(["south-row"]);

    const sibling = await isolated.getInventory({
      scope: {
        kind: "office",
        context: {
          role: "branch",
          officeId: "branch-south-1",
          branchStockTracking: true,
        },
      },
      search: "",
      lowStockOnly: false,
    });
    expect(sibling.rows.map((row) => row.id)).toEqual(["south-branch-row"]);

    const central = await isolated.getInventory({
      scope: admin,
      search: "",
      lowStockOnly: false,
    });
    expect(central.rows.map((row) => row.id)).toEqual(["central-1"]);
  });

  test("an empty scope returns empty rows with zero counts", async () => {
    const empty = createMockInventoryRepository({
      now: NOW,
      fixture: { admin: [], office: [] },
    });
    const snapshot = await empty.getInventory({
      scope: admin,
      search: "",
      lowStockOnly: false,
    });

    expect(snapshot.rows).toEqual([]);
    expect(snapshot.totalCount).toBe(0);
    expect(snapshot.lowStockCount).toBe(0);
  });
});
