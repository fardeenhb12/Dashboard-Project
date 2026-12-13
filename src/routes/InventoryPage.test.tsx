import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import App from "../App";
import { resetLocation } from "../app/location";
import { createMockInventoryRepository } from "../data/inventoryRepository";
import type { InventoryRepository, InventorySnapshot } from "../domain/inventory";

const NOW = new Date("2026-12-09T12:00:00Z");
const now = () => NOW;

function renderAt(
  path: string,
  repository = createMockInventoryRepository({ now: NOW }),
) {
  resetLocation(path);
  return render(<App inventoryRepository={repository} now={now} />);
}

function snapshot(label: string, officeId = "zone-north"): InventorySnapshot {
  return {
    scopeLabel: label,
    roleLabel: "Zone",
    generatedAt: NOW.toISOString(),
    rows: [
      {
        id: label,
        officeId,
        officeName: label,
        sku: label.toUpperCase(),
        name: label,
        available: 1,
        reorderLevel: 2,
        unit: "each",
      },
    ],
    totalCount: 1,
    lowStockCount: 1,
    stockHidden: false,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => resetLocation("/"));

describe("inventory page", () => {
  test("renders the admin catalog with the required columns and central rows", async () => {
    renderAt("/inventory");

    expect(
      screen.getByRole("heading", { level: 1, name: "Inventory" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Admin · Central warehouse")).toBeInTheDocument();

    const table = await screen.findByRole("table", { name: "Stationery inventory" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["SKU", "Item", "Unit", "Available", "Reorder level"]);

    expect(within(table).getAllByRole("row")).toHaveLength(9);
    expect(within(table).getByText("STA-001")).toBeInTheDocument();
    expect(within(table).getByText("Ballpoint Pens")).toBeInTheDocument();
    expect(within(table).getByText("40")).toBeInTheDocument();
    expect(within(table).getByText("20")).toBeInTheDocument();
    expect(screen.getByText("8 of 8 items")).toBeInTheDocument();
  });

  test("shows a busy loading region while the repository is pending", () => {
    const pending: InventoryRepository = { getInventory: () => new Promise(() => {}) };
    renderAt("/inventory", pending);

    expect(screen.getByText(/loading inventory/i)).toBeInTheDocument();
    expect(screen.getByText(/loading inventory/i).closest("[aria-busy]")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("search filters rows and round-trips through the URL", async () => {
    const { unmount } = renderAt("/inventory");

    const search = await screen.findByLabelText("Search items");
    fireEvent.change(search, { target: { value: "tape" } });

    await waitFor(() => expect(window.location.search).toContain("q=tape"));
    await waitFor(() => expect(screen.getByRole("table")).toHaveTextContent("Tape"));
    expect(screen.getByRole("table")).not.toHaveTextContent("Stapler");
    expect(screen.getByText("1 of 8 items")).toBeInTheDocument();
    unmount();

    renderAt("/inventory?q=tape");
    expect(await screen.findByLabelText("Search items")).toHaveValue("tape");
    expect(await screen.findByRole("table")).toHaveTextContent("Tape");
    expect(screen.getByRole("table")).not.toHaveTextContent("Stapler");
  });

  test("multiword search keeps spaces during character-by-character typing", async () => {
    renderAt("/inventory?role=zone&office=zone-north");
    await screen.findByRole("table", { name: "Stationery inventory" });
    const search = screen.getByRole<HTMLInputElement>("searchbox", {
      name: "Search items",
    });
    for (const character of "A4 paper") {
      fireEvent.change(search, { target: { value: search.value + character } });
    }
    expect(search).toHaveValue("A4 paper");
    expect(new URLSearchParams(window.location.search).get("q")).toBe("A4 paper");
    const table = await screen.findByRole("table", { name: "Stationery inventory" });
    expect(within(table).getAllByRole("row")).toHaveLength(2);
    expect(table).toHaveTextContent("A4 paper");
  });

  test("search whitespace round-trips without changing normalized matching", async () => {
    const { unmount } = renderAt("/inventory?role=zone&office=zone-north");
    await screen.findByRole("table", { name: "Stationery inventory" });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " A4 paper " } });
    expect(screen.getByRole("searchbox")).toHaveValue(" A4 paper ");
    const href = window.location.pathname + window.location.search;
    expect(new URLSearchParams(window.location.search).get("q")).toBe(" A4 paper ");
    expect(await screen.findByRole("table")).toHaveTextContent("A4 paper");
    unmount();
    renderAt(href);
    expect(screen.getByRole("searchbox")).toHaveValue(" A4 paper ");
    expect(within(await screen.findByRole("table")).getAllByRole("row")).toHaveLength(2);
  });

  test("the low-stock checkbox and dashboard link both drive status=low", async () => {
    renderAt("/inventory?status=low");

    const toggle = await screen.findByLabelText("Low stock only");
    expect(toggle).toBeChecked();
    const filtered = await screen.findByRole("table");
    expect(within(filtered).getAllByRole("row")).toHaveLength(7);

    fireEvent.click(toggle);
    await waitFor(() => expect(window.location.search).not.toContain("status=low"));
    await waitFor(() =>
      expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(9),
    );
  });

  test("a zone drill shows only that zone's rows and returns to its dashboard", async () => {
    const fixture = {
      admin: [],
      office: [
        {
          id: "north-row",
          officeId: "zone-north",
          sku: "NORTH",
          name: "North only",
          available: 4,
          reorderLevel: 1,
          unit: "each",
        },
        {
          id: "south-row",
          officeId: "zone-south",
          sku: "SOUTH",
          name: "South only",
          available: 4,
          reorderLevel: 1,
          unit: "each",
        },
      ],
    };
    renderAt(
      "/inventory?role=zone&office=zone-north&range=30",
      createMockInventoryRepository({ now: NOW, fixture }),
    );

    expect(screen.getByText("Zone · North Zone")).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "Stationery inventory" });
    expect(within(table).getByText("North only")).toBeInTheDocument();
    expect(within(table).queryByText("South only")).not.toBeInTheDocument();
    expect(screen.getByText(/synthetic data · not access control/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to dashboard" })).toHaveAttribute(
      "href",
      "/zone?office=zone-north&range=30",
    );
  });

  test("a branch with stock tracking off shows the notice and never asks for balances", async () => {
    const repository: InventoryRepository = {
      getInventory: vi.fn(async () => snapshot("unused")),
    };
    renderAt("/inventory?role=branch&office=branch-south-1&stock=off", repository);

    expect(screen.getByText(/branch stock tracking is off/i)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Search items")).not.toBeInTheDocument();
    await waitFor(() => expect(repository.getInventory).not.toHaveBeenCalled());
  });

  test("a branch tracks stock by default now that Q-01 is answered", async () => {
    renderAt("/inventory?role=branch&office=branch-south-1");

    expect(
      await screen.findByRole("table", { name: "Stationery inventory" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/branch stock tracking is off/i)).not.toBeInTheDocument();
  });

  test("a branch with stock tracking on shows only its own balances", async () => {
    renderAt("/inventory?role=branch&office=branch-south-1&stock=on");

    const table = await screen.findByRole("table", { name: "Stationery inventory" });
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(within(table).getByText("60")).toBeInTheDocument();
    expect(screen.queryByText(/stock tracking is off/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to dashboard" })).toHaveAttribute(
      "href",
      "/branch?office=branch-south-1&range=7&stock=on",
    );
  });

  test("error shows a retry that reloads only the data", async () => {
    const success = createMockInventoryRepository({ now: NOW });
    let calls = 0;
    const repository: InventoryRepository = {
      getInventory(query) {
        calls += 1;
        if (calls === 1) return Promise.reject(new Error("boom"));
        return success.getInventory(query);
      },
    };
    renderAt("/inventory?status=low", repository);

    expect(await screen.findByText("Could not load inventory.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("table")).toHaveTextContent("Stapler");
    expect(calls).toBe(2);
    expect(screen.getByLabelText("Low stock only")).toBeChecked();
  });

  test("empty, no-match, and all-above-reorder states are distinct", async () => {
    const empty = createMockInventoryRepository({
      now: NOW,
      fixture: { admin: [], office: [] },
    });
    const { unmount } = renderAt("/inventory", empty);
    expect(
      await screen.findByText("No stock recorded for this scope."),
    ).toBeInTheDocument();
    unmount();

    renderAt("/inventory?q=zzz");
    expect(await screen.findByText("No items match “zzz”.")).toBeInTheDocument();
    resetLocation("/");

    const healthy = createMockInventoryRepository({
      now: NOW,
      fixture: {
        admin: [
          {
            id: "ok",
            sku: "OK",
            name: "Healthy",
            available: 9,
            reorderLevel: 2,
            unit: "each",
          },
        ],
        office: [],
      },
    });
    renderAt("/inventory?status=low", healthy);
    expect(
      await screen.findByText("All items are above their reorder level."),
    ).toBeInTheDocument();
  });

  test("a late response for the previous office cannot replace the current view", async () => {
    const north = deferred<InventorySnapshot>();
    const south = deferred<InventorySnapshot>();
    const repository: InventoryRepository = {
      getInventory(query) {
        const officeId =
          query.scope.kind === "office" ? query.scope.context.officeId : "";
        return officeId === "zone-north" ? north.promise : south.promise;
      },
    };
    renderAt("/inventory?role=zone&office=zone-north", repository);

    act(() => resetLocation("/inventory?role=zone&office=zone-south"));
    await act(async () => {
      south.resolve(snapshot("South only", "zone-south"));
    });
    expect(await screen.findByText("South only")).toBeInTheDocument();

    await act(async () => {
      north.resolve(snapshot("North only"));
    });
    expect(screen.queryByText("North only")).not.toBeInTheDocument();
    expect(screen.getByText("South only")).toBeInTheDocument();
  });
});
