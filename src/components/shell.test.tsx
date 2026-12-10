import { beforeEach, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "../App";
import { resetLocation } from "../app/location";
import { StatusPill } from "./StatusPill";

beforeEach(() => {
  window.localStorage.clear();
  resetLocation("/");
});

test("the shell shows the brand and every section", () => {
  render(<App />);

  expect(screen.getByText("Stationery Ops")).toBeInTheDocument();
  const nav = screen.getByRole("navigation", { name: "Sections" });
  for (const label of ["Dashboard", "Inventory", "Requests", "Transfers", "Ledger"]) {
    expect(nav).toHaveTextContent(label);
  }
});

test("the current section is marked", () => {
  resetLocation("/requests");
  render(<App />);
  expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.getByRole("link", { name: "Inventory" })).not.toHaveAttribute(
    "aria-current",
  );
});

test("an approval screen keeps Requests marked as the section", () => {
  resetLocation("/approvals/req-review?role=zone&office=zone-south");
  render(<App />);
  expect(screen.getByRole("link", { name: "Requests" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("status pills carry a tone and the status text", () => {
  render(<StatusPill status="Awaiting Stock" />);
  const pill = screen.getByText("Awaiting Stock");
  expect(pill).toHaveClass("status-pill-warning");
});
