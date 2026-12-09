import { describe, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { DEFAULT_FILTERS } from "../app/dashboardFilters";
import {
  createMockDashboardRepository,
  defaultDashboardQuery,
} from "../data/dashboardRepository";
import type { ItemRow, RequestRow } from "../domain/dashboard";
import { AttentionRail } from "./AttentionRail";

const NOW = new Date("2026-12-07T12:00:00.000Z");

function item(index: number): ItemRow {
  return {
    id: `item-${index}`,
    sku: `STA-${index}`,
    name: `Item ${index}`,
    available: 0,
    reorderLevel: 5,
    unit: "piece",
  };
}

function request(index: number): RequestRow {
  return {
    id: `req-${index}`,
    reference: `REQ-${2000 + index}`,
    zoneId: "zone-north",
    zoneName: "North Zone",
    status: "Submitted",
    submittedAt: NOW.toISOString(),
    itemCount: 1,
  };
}

function group(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

describe("AttentionRail", () => {
  test("renders the repository's order for the default query", async () => {
    const snapshot = await createMockDashboardRepository({ now: NOW }).getSnapshot(
      defaultDashboardQuery(NOW),
    );

    render(
      <AttentionRail
        lowStock={snapshot.attention.lowStock}
        pending={snapshot.attention.pending}
        filters={DEFAULT_FILTERS}
      />,
    );

    const names = within(group("Low stock"))
      .getAllByRole("link")
      .map((link) => link.firstElementChild?.textContent ?? "");
    expect(names).toEqual([
      "Stapler",
      "A4 Paper",
      "Whiteboard Markers",
      "Glue Stick",
      "Binder Clips",
    ]);

    const references = within(group("Pending requests"))
      .getAllByRole("link")
      .map((link) => link.firstElementChild?.textContent ?? "");
    expect(references).toEqual([
      "REQ-1001",
      "REQ-1007",
      "REQ-1010",
      "REQ-1002",
      "REQ-1008",
    ]);
  });

  test("shows at most five entries per group even when handed more", () => {
    render(
      <AttentionRail
        lowStock={Array.from({ length: 8 }, (_, i) => item(i))}
        pending={Array.from({ length: 8 }, (_, i) => request(i))}
        filters={DEFAULT_FILTERS}
      />,
    );

    expect(within(group("Low stock")).getAllByRole("link")).toHaveLength(5);
    expect(within(group("Pending requests")).getAllByRole("link")).toHaveLength(5);
  });

  test("each group has its own empty sentence", () => {
    const { rerender } = render(
      <AttentionRail lowStock={[]} pending={[request(1)]} filters={DEFAULT_FILTERS} />,
    );
    expect(
      within(group("Low stock")).getByText("All items above reorder level."),
    ).toBeVisible();
    expect(screen.queryByText("No requests waiting.")).not.toBeInTheDocument();

    rerender(
      <AttentionRail lowStock={[item(1)]} pending={[]} filters={DEFAULT_FILTERS} />,
    );
    expect(
      within(group("Pending requests")).getByText("No requests waiting."),
    ).toBeVisible();
    expect(screen.queryByText("All items above reorder level.")).not.toBeInTheDocument();
  });

  test("entries link to the filtered inventory and requests routes", () => {
    render(
      <AttentionRail
        lowStock={[item(1)]}
        pending={[request(1)]}
        filters={{ ...DEFAULT_FILTERS, zone: "zone-north" }}
      />,
    );

    expect(within(group("Low stock")).getByRole("link").getAttribute("href")).toMatch(
      /^\/inventory\?status=low&/,
    );
    expect(
      within(group("Pending requests")).getByRole("link").getAttribute("href"),
    ).toMatch(/^\/requests\?status=pending&q=REQ-2001&zone=zone-north/);
  });
});
