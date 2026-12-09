import { describe, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { DEFAULT_FILTERS } from "../app/dashboardFilters";
import { HOUR_MS } from "../data/time";
import type { TransactionRow } from "../domain/dashboard";
import { TransactionsPanel } from "./TransactionsPanel";

const NOW = new Date("2026-12-07T12:00:00.000Z");

function row(hours: number, overrides: Partial<TransactionRow> = {}): TransactionRow {
  const id = `tx-${String(hours).padStart(2, "0")}`;
  return {
    id,
    occurredAt: new Date(NOW.getTime() - hours * HOUR_MS).toISOString(),
    itemId: `item-${id}`,
    itemName: `Item ${id}`,
    zoneId: "zone-north",
    zoneName: "North Zone",
    quantity: hours,
    direction: "in",
    ...overrides,
  };
}

function dataRows(): HTMLElement[] {
  return within(screen.getByRole("table")).getAllByRole("row").slice(1);
}

describe("TransactionsPanel", () => {
  test("renders at most ten rows, newest first", () => {
    const twelve = Array.from({ length: 12 }, (_, index) => row(index + 1)).reverse();

    render(<TransactionsPanel rows={twelve} filters={DEFAULT_FILTERS} />);

    const rows = dataRows();
    expect(rows).toHaveLength(10);
    expect(within(rows[0]).getAllByRole("cell")[1]).toHaveTextContent("Item tx-01");
    expect(within(rows[9]).getAllByRole("cell")[1]).toHaveTextContent("Item tx-10");
  });

  test("names the five columns and reads a central entry as Central", () => {
    render(
      <TransactionsPanel
        rows={[row(3, { zoneId: null, zoneName: null, quantity: 5, direction: "out" })]}
        filters={DEFAULT_FILTERS}
      />,
    );

    for (const name of ["Date", "Item", "Zone", "Quantity", "Direction"]) {
      expect(screen.getByRole("columnheader", { name })).toBeInTheDocument();
    }

    const cells = within(dataRows()[0]).getAllByRole("cell");
    expect(cells[2]).toHaveTextContent("Central");
    expect(cells[3]).toHaveTextContent("5");
    expect(cells[4]).toHaveTextContent("out");
  });

  test("each column header carries the same column class as its cells, so the mobile collapse hides both", () => {
    render(<TransactionsPanel rows={[row(1)]} filters={DEFAULT_FILTERS} />);

    const headers = screen.getAllByRole("columnheader");
    const cells = within(dataRows()[0]).getAllByRole("cell");

    expect(headers).toHaveLength(cells.length);
    headers.forEach((header, index) => {
      expect(header.className).not.toBe("");
      expect(header.className).toBe(cells[index].className);
    });
  });

  test("renders row times in local time, not the raw UTC ISO string", () => {
    const local = new Date(2026, 11, 7, 9, 5);
    render(
      <TransactionsPanel
        rows={[row(1, { occurredAt: local.toISOString() })]}
        filters={DEFAULT_FILTERS}
      />,
    );

    expect(within(dataRows()[0]).getAllByRole("cell")[0]).toHaveTextContent(
      "2026-12-07 09:05",
    );
  });

  test("every row reaches the ledger through its item link with the active filters", () => {
    const filters = {
      ...DEFAULT_FILTERS,
      zone: "zone-south" as const,
      range: "30" as const,
    };

    render(<TransactionsPanel rows={[row(1), row(2)]} filters={filters} />);

    expect(screen.getByRole("link", { name: "Item tx-01" })).toHaveAttribute(
      "href",
      "/ledger?item=item-tx-01&zone=zone-south&range=30",
    );
    expect(screen.getByRole("link", { name: "Item tx-02" })).toHaveAttribute(
      "href",
      "/ledger?item=item-tx-02&zone=zone-south&range=30",
    );
  });

  test("an empty window says No movements yet. and links to the filtered ledger", () => {
    const filters = { ...DEFAULT_FILTERS, zone: "zone-north" as const };

    render(<TransactionsPanel rows={[]} filters={filters} />);

    expect(screen.getByText(/no movements yet\./i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the ledger" })).toHaveAttribute(
      "href",
      "/ledger?zone=zone-north&range=7",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
