import { beforeEach, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { createRequestStore } from "../data/requestStore";
import { LedgerListPage } from "./LedgerListPage";
import { RequestsListPage } from "./RequestsListPage";
import { TransfersListPage } from "./TransfersListPage";

const NOW = new Date("2026-12-10T06:00:00.000Z");

beforeEach(() => {
  window.localStorage.clear();
});

test("the request list shows the branch's own requests with status pills", () => {
  resetLocation("/requests?role=branch&office=branch-north-1");
  render(<RequestsListPage />);

  const table = screen.getByRole("table", { name: "Requests" });
  expect(table).toHaveTextContent("ST-REQ-2026-00001");
  expect(table).not.toHaveTextContent("ST-REQ-2026-00002");
  expect(screen.getAllByText("Submitted").length).toBeGreaterThan(0);
});

test("the transfer list shows dispatched requests and receipt progress", () => {
  resetLocation("/transfers?role=branch&office=branch-south-1");
  render(<TransfersListPage />);

  const table = screen.getByRole("table", { name: "Transfers" });
  expect(table).toHaveTextContent("ST-REQ-2026-00008");
  expect(table).toHaveTextContent("0 / 6");
  expect(screen.getByRole("link", { name: "Open" })).toHaveAttribute(
    "href",
    "/receipts/req-dispatched?role=branch&office=branch-south-1",
  );
});

test("the ledger lists reserve rows once a decision reserves stock", () => {
  const store = createRequestStore({ now: () => NOW });
  const decided = store.decide(
    {
      id: "approver-1",
      name: "Approver",
      role: "zone_approver",
      officeId: "zone-south",
      approveBeyondAvailableStockAt: [],
    },
    "req-review",
    [{ lineId: "l-rev-1", approvedQuantity: 12 }],
  );
  expect(decided.ok).toBe(true);

  resetLocation("/ledger?role=admin");
  render(<LedgerListPage />);

  const table = screen.getByRole("table", { name: "Stock ledger" });
  expect(table).toHaveTextContent("A4 Paper");
  expect(table).toHaveTextContent("Reserve");
  expect(table).toHaveTextContent("12");
  expect(table).toHaveTextContent("ST-REQ-2026-00002");
});

test("the ledger shows before and after for an adjustment and no draft link", () => {
  const store = createRequestStore({ now: () => NOW });
  const adjusted = store.adjustStock(
    {
      id: "admin-manager",
      name: "Admin Manager",
      role: "admin_inv_manager",
      officeId: "admin",
      approveBeyondAvailableStockAt: [],
    },
    { officeId: "admin", itemId: "item-paper", delta: -2, reason: "Two reams damaged" },
  );
  expect(adjusted.ok).toBe(true);

  resetLocation("/ledger?role=admin");
  render(<LedgerListPage />);

  const table = screen.getByRole("table", { name: "Stock ledger" });
  expect(table).toHaveTextContent("Adjustment");
  expect(table).toHaveTextContent("120 → 118");
  expect(table).toHaveTextContent("Two reams damaged");
  expect(screen.queryByRole("link", { name: "Draft" })).toBeNull();
});

test("the ledger is empty for an office with no movements", () => {
  resetLocation("/ledger?role=branch&office=branch-north-2");
  const store = createRequestStore({ now: () => NOW });
  expect(store.getSnapshot().ledger).toEqual([]);
  render(<LedgerListPage />);
  expect(screen.getByText(/No stock movements recorded/)).toBeInTheDocument();
});

test("links replenishment transfers with role=zone", () => {
  resetLocation("/transfers?role=zone&office=zone-south");
  render(<TransfersListPage />);

  const hrefs = screen
    .getAllByRole("link", { name: "Open" })
    .map((link) => link.getAttribute("href"));
  expect(hrefs).toContain("/receipts/req-received?role=zone&office=zone-south");
});

test("defaults request detail links without URL context to role=branch", () => {
  resetLocation("/requests");
  render(<RequestsListPage />);

  const hrefs = screen
    .getAllByRole("link", { name: "Open" })
    .map((link) => link.getAttribute("href"));
  expect(hrefs.length).toBeGreaterThan(0);
  expect(
    hrefs.some((href) =>
      /^\/approvals\/.+\?role=branch&office=branch-north-1$/.test(href ?? ""),
    ),
  ).toBe(true);
});
