import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import App from "../App";
import { resetLocation } from "../app/location";
import { createRequestStore } from "../data/requestStore";

function fill(names: Record<string, string>) {
  for (const [label, value] of Object.entries(names)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

beforeEach(() => {
  window.localStorage.clear();
});

test("the admin manager records a central adjustment with before and after", () => {
  window.localStorage.setItem("stationery.demoActor.v1", "admin_inv_manager-admin-1");
  resetLocation("/adjustments");
  render(<App />);

  fireEvent.change(screen.getByLabelText("Item"), { target: { value: "item-paper" } });
  expect(screen.getByLabelText("Item")).toHaveValue("item-paper");
  expect(screen.getByText("Current available: 120")).toBeInTheDocument();
  fill({ Change: "5", Reason: "Opening count was short" });
  fireEvent.click(screen.getByRole("button", { name: "Record adjustment" }));

  expect(screen.getByText("Adjusted A4 Paper: 120 → 125.")).toBeInTheDocument();
  expect(screen.getByText("Current available: 125")).toBeInTheDocument();
  const table = screen.getByRole("table", { name: "Recent adjustments" });
  expect(table).toHaveTextContent("120 → 125");
  expect(table).toHaveTextContent("Opening count was short");

  const store = createRequestStore();
  const paper = store
    .listBalances("admin")
    .find((balance) => balance.itemId === "item-paper");
  expect(paper?.available).toBe(125);
});

test("a zone manager adjusts only their own zone", () => {
  window.localStorage.setItem("stationery.demoActor.v1", "zone_inv_manager-zone-north-1");
  resetLocation("/adjustments?role=zone&office=zone-north");
  render(<App />);

  expect(screen.getByText("North Zone")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Item"), { target: { value: "item-paper" } });
  expect(screen.getByText("Current available: 24")).toBeInTheDocument();
  fill({ Change: "-4", Reason: "Four reams water damaged" });
  fireEvent.click(screen.getByRole("button", { name: "Record adjustment" }));

  expect(screen.getByText("Adjusted A4 Paper: 24 → 20.")).toBeInTheDocument();
  const store = createRequestStore();
  expect(
    store.listBalances("zone-north").find((balance) => balance.itemId === "item-paper")
      ?.available,
  ).toBe(20);
  expect(
    store.listBalances("admin").find((balance) => balance.itemId === "item-paper")
      ?.available,
  ).toBe(120);
  expect(
    store.getSnapshot().ledger.filter((entry) => entry.officeId === "zone-north"),
  ).toHaveLength(1);
});

test("a blank reason is refused without touching the balance", () => {
  window.localStorage.setItem("stationery.demoActor.v1", "admin_inv_manager-admin-1");
  resetLocation("/adjustments");
  render(<App />);

  fill({ Change: "5", Reason: "   " });
  fireEvent.click(screen.getByRole("button", { name: "Record adjustment" }));

  expect(screen.getByText("A reason is required.")).toBeInTheDocument();
  expect(createRequestStore().getSnapshot().ledger).toHaveLength(0);
});

test("an actor without adjustment authority sees why", () => {
  window.localStorage.setItem("stationery.demoActor.v1", "auditor-admin-1");
  resetLocation("/adjustments");
  render(<App />);

  expect(
    screen.getByText(/Only an Admin Inventory Manager or a Zone Inventory Manager/),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Record adjustment" })).toBeNull();
});

test("the header nav links to adjustments and marks it current", () => {
  resetLocation("/adjustments");
  render(<App />);

  expect(screen.getByRole("link", { name: "Adjustments" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
