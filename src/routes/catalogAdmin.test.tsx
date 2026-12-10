import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { createCatalogStore } from "../data/catalogStore";
import { CatalogAdminPage } from "./CatalogAdminPage";

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("stationery.demoActor.v1", "admin_inv_manager-admin-1");
});

function fill(names: Record<string, string>) {
  for (const [label, value] of Object.entries(names)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
}

test("lists the seeded catalog for the Admin Inventory Manager", () => {
  render(<CatalogAdminPage />);
  expect(screen.getByRole("table", { name: "Catalog items" })).toBeInTheDocument();
  expect(screen.getByText("A4 Paper")).toBeInTheDocument();
  expect(screen.getAllByText("Active").length).toBeGreaterThan(0);
});

test("creates an item and persists it", () => {
  render(<CatalogAdminPage />);
  fill({ SKU: "STA-099", Name: "Highlighter", Unit: "pack" });
  fireEvent.click(screen.getByRole("button", { name: "Create item" }));

  expect(screen.getByText("Item created.")).toBeInTheDocument();
  expect(screen.getByText("Highlighter")).toBeInTheDocument();
  expect(
    createCatalogStore().list().some((item) => item.sku === "STA-099"),
  ).toBe(true);
});

test("refuses a duplicate SKU", () => {
  render(<CatalogAdminPage />);
  fill({ SKU: "STA-002", Name: "Duplicate" , Unit: "ream"});
  fireEvent.click(screen.getByRole("button", { name: "Create item" }));
  expect(screen.getByText("That SKU already exists.")).toBeInTheDocument();
});

test("deactivates an item", () => {
  render(<CatalogAdminPage />);
  const buttons = screen.getAllByRole("button", { name: "Deactivate" });
  fireEvent.click(buttons[0]);
  expect(screen.getByText("Item deactivated.")).toBeInTheDocument();
  expect(screen.getAllByText("Inactive").length).toBe(1);
});

test("asks a non-admin actor to switch", () => {
  window.localStorage.setItem("stationery.demoActor.v1", "auditor-admin-1");
  render(<CatalogAdminPage />);
  expect(
    screen.getByText(/Only an Admin Inventory Manager can change the catalog/),
  ).toBeInTheDocument();
});
