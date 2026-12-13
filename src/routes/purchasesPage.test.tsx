import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import App from "../App";
import { resetLocation } from "../app/location";

const NOW = () => new Date("2026-12-13T06:00:00.000Z");
const ADMIN_MANAGER = "admin_inv_manager-admin-1";

beforeEach(() => {
  window.localStorage.clear();
});

test("only an Admin Inventory Manager may record a purchase", () => {
  resetLocation("/purchases");
  render(<App now={NOW} />);

  expect(screen.getByRole("heading", { level: 1, name: "Purchases" })).toBeInTheDocument();
  expect(
    screen.getByText(/Only an Admin Inventory Manager can record a purchase/),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Record purchase" })).toBeNull();
});

test("recording a purchase posts stock and lists it", () => {
  window.localStorage.setItem("stationery.demoActor.v1", ADMIN_MANAGER);
  resetLocation("/purchases");
  render(<App now={NOW} />);

  fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "3" } });
  fireEvent.change(screen.getByLabelText("Reference"), {
    target: { value: "PO-9001" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Record purchase" }));

  expect(screen.getByText(/Recorded 3 ×/)).toBeInTheDocument();

  const table = screen.getByRole("table", { name: "Recent purchases" });
  expect(within(table).getByText("PO-9001")).toBeInTheDocument();
  expect(within(table).getByText("+3")).toBeInTheDocument();
  expect(within(table).getByText("2026-12-13")).toBeInTheDocument();
});

test("a purchase row appears in the stock ledger", () => {
  window.localStorage.setItem("stationery.demoActor.v1", ADMIN_MANAGER);
  resetLocation("/purchases");
  const view = render(<App now={NOW} />);

  fireEvent.change(screen.getByLabelText("Reference"), {
    target: { value: "PO-9002" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Record purchase" }));
  view.unmount();

  resetLocation("/ledger");
  render(<App now={NOW} />);

  const ledger = screen.getByRole("table", { name: "Stock ledger" });
  expect(within(ledger).getByText("Purchase")).toBeInTheDocument();
  expect(within(ledger).getByText("PO-9002")).toBeInTheDocument();
});

test("a refused purchase explains why and leaves the balance alone", () => {
  window.localStorage.setItem("stationery.demoActor.v1", ADMIN_MANAGER);
  resetLocation("/purchases");
  render(<App now={NOW} />);

  fireEvent.click(screen.getByRole("button", { name: "Record purchase" }));

  expect(screen.getByText("A reference is required.")).toBeInTheDocument();
  expect(screen.queryByRole("table", { name: "Recent purchases" })).toBeNull();
});

test("the header nav links to purchases and marks it current", () => {
  window.localStorage.setItem("stationery.demoActor.v1", ADMIN_MANAGER);
  resetLocation("/purchases");
  render(<App now={NOW} />);

  expect(screen.getByRole("link", { name: "Purchases" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
