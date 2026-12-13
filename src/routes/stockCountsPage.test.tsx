import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import App from "../App";
import { resetLocation } from "../app/location";

const ADMIN_MANAGER = "admin_inv_manager-admin-1";

beforeEach(() => {
  window.localStorage.clear();
});

function enableStockCounts(): void {
  window.localStorage.setItem(
    "stationery.settings.v1",
    JSON.stringify({ settings: { branchStockTracking: false, stockCounts: true } }),
  );
}

test("only inventory managers may count stock", () => {
  resetLocation("/stock-counts");
  render(<App />);

  expect(
    screen.getByRole("heading", { level: 1, name: "Stock counts" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Only an Admin Inventory Manager or a Zone Inventory Manager/),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Complete count" })).toBeNull();
});

test("the screen says so when Q-07 is switched off", () => {
  window.localStorage.setItem("stationery.demoActor.v1", ADMIN_MANAGER);
  resetLocation("/stock-counts");
  render(<App />);

  expect(
    screen.getByText(/Stock counts are switched off. Turn on Q-07 in Settings/),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Complete count" })).toBeNull();
});

test("completing a count posts variances and lists the session", () => {
  window.localStorage.setItem("stationery.demoActor.v1", ADMIN_MANAGER);
  enableStockCounts();
  resetLocation("/stock-counts");
  render(<App />);

  const table = screen.getByRole("table", { name: "Items to count" });
  const paperRow = within(table).getByText("A4 Paper").closest("tr")!;
  expect(within(paperRow).getByText("120")).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Counted quantity for A4 Paper"), {
    target: { value: "118" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Complete count" }));

  expect(screen.getByText("Counted 1 items · 1 variance posted.")).toBeInTheDocument();

  const sessions = screen.getByRole("table", { name: "Stock count sessions" });
  const row = within(sessions).getAllByRole("row")[1];
  expect(within(row).getAllByText("1")).toHaveLength(2);
  expect(within(row).getByText("Admin Office")).toBeInTheDocument();
});

test("a count needs at least one counted quantity", () => {
  window.localStorage.setItem("stationery.demoActor.v1", ADMIN_MANAGER);
  enableStockCounts();
  resetLocation("/stock-counts");
  render(<App />);

  fireEvent.click(screen.getByRole("button", { name: "Complete count" }));

  expect(screen.getByText("Enter at least one counted quantity.")).toBeInTheDocument();
  expect(
    screen.queryByRole("table", { name: "Stock count sessions" }),
  ).toBeNull();
});

test("the header nav links to stock counts and marks it current", () => {
  window.localStorage.setItem("stationery.demoActor.v1", ADMIN_MANAGER);
  resetLocation("/stock-counts");
  render(<App />);

  expect(screen.getByRole("link", { name: "Stock counts" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
