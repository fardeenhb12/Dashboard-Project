import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { ReportsPage } from "./ReportsPage";

beforeEach(() => {
  window.localStorage.clear();
  resetLocation("/reports");
});

test("renders KPI cards and the inventory report by default", () => {
  render(<ReportsPage />);

  expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();
  for (const label of [
    "Avg processing",
    "Avg fulfilment",
    "Fulfilled in full",
    "On time",
    "Pending",
    "Overdue",
  ]) {
    expect(screen.getByText(label)).toBeInTheDocument();
  }
  expect(screen.getByRole("table", { name: "Inventory by office" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /download csv/i })).toBeInTheDocument();
});

test("switching report changes the table and the URL", async () => {
  render(<ReportsPage />);
  fireEvent.click(screen.getByRole("link", { name: "Request history" }));

  await waitFor(() => expect(window.location.search).toContain("report=requests"));
  expect(await screen.findByRole("table", { name: "Request history" })).toHaveTextContent(
    "ST-REQ-2026-00001",
  );
});

test("a branch actor sees only their own requests", () => {
  resetLocation("/reports?report=requests&role=branch&office=branch-north-1");
  render(<ReportsPage />);

  const table = screen.getByRole("table", { name: "Request history" });
  expect(table).toHaveTextContent("ST-REQ-2026-00001");
  expect(table).not.toHaveTextContent("ST-REQ-2026-00002");
  expect(screen.getByText(/on time target 7 days/)).toBeInTheDocument();
});

test("filters write to the URL", async () => {
  render(<ReportsPage />);
  fireEvent.change(screen.getByLabelText("Category"), {
    target: { value: "Office consumables" },
  });
  await waitFor(() =>
    expect(window.location.search).toContain("category=Office+consumables"),
  );
});

test("the consumption report draws the moving-average reference line", () => {
  resetLocation("/reports?report=consumption");
  render(<ReportsPage />);

  expect(screen.getByText(/dashed line is the/)).toBeInTheDocument();
  expect(screen.getAllByRole("article", { name: /Forecast for/ }).length).toBeGreaterThan(
    0,
  );
});

test("switching report tabs preserves role scoping for branch actors", async () => {
  resetLocation("/reports?report=inventory&role=branch&office=branch-north-1");
  render(<ReportsPage />);

  fireEvent.click(screen.getByRole("link", { name: "Request history" }));

  await waitFor(() => expect(window.location.search).toContain("report=requests"));
  expect(window.location.search).toContain("role=branch");
  expect(window.location.search).toContain("office=branch-north-1");

  const table = await screen.findByRole("table", { name: "Request history" });
  expect(table).toHaveTextContent("ST-REQ-2026-00001");
  expect(table).not.toHaveTextContent("ST-REQ-2026-00002");
});
