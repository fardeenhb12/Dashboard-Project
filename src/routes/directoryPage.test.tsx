import { beforeEach, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import App from "../App";
import { resetLocation } from "../app/location";

beforeEach(() => {
  window.localStorage.clear();
});

test("the admin view lists every office and every person", () => {
  resetLocation("/directory");
  render(<App />);

  expect(screen.getByRole("heading", { level: 1, name: "Directory" })).toBeInTheDocument();
  expect(screen.getByRole("table", { name: "Offices" })).toBeInTheDocument();
  expect(screen.getByRole("table", { name: "People" })).toBeInTheDocument();

  const offices = screen.getByRole("table", { name: "Offices" });
  expect(within(offices).getAllByText("Admin Office").length).toBeGreaterThan(0);
  expect(within(offices).getAllByText("North Zone").length).toBeGreaterThan(0);
  expect(within(offices).getAllByText("North Branch 1").length).toBeGreaterThan(0);

  const people = screen.getByRole("table", { name: "People" });
  expect(within(people).getAllByText("Admin Approver").length).toBeGreaterThan(0);
  expect(within(people).getAllByText("North Branch 1").length).toBeGreaterThan(0);
});

test("a branch actor sees only their branch and its people", () => {
  window.localStorage.setItem("stationery.demoActor.v1", "br_requester-branch-north-1-1");
  resetLocation("/directory?role=branch&office=branch-north-1");
  render(<App />);

  const offices = screen.getByRole("table", { name: "Offices" });
  expect(within(offices).getAllByRole("row")).toHaveLength(2);
  expect(within(offices).getAllByText("North Branch 1").length).toBeGreaterThan(0);
  expect(within(offices).queryByText("Admin Office")).toBeNull();
  expect(within(offices).queryByText("South Zone")).toBeNull();

  const people = screen.getByRole("table", { name: "People" });
  expect(within(people).getAllByText("North Branch 1")).toHaveLength(4);
});

test("a zone actor sees their zone and its branches", () => {
  window.localStorage.setItem("stationery.demoActor.v1", "zone_approver-zone-north-1");
  resetLocation("/directory?role=zone&office=zone-north");
  render(<App />);

  const offices = screen.getByRole("table", { name: "Offices" });
  expect(within(offices).getAllByText("North Zone").length).toBeGreaterThan(0);
  expect(within(offices).getAllByText("North Branch 1").length).toBeGreaterThan(0);
  expect(within(offices).getByText("North Branch 2")).toBeInTheDocument();
  expect(within(offices).queryByText("South Zone")).toBeNull();
});

test("broken query params fall back to the admin view", () => {
  resetLocation("/directory?role=mars&office=mars");
  render(<App />);

  expect(screen.getByRole("heading", { level: 1, name: "Directory" })).toBeInTheDocument();
  expect(screen.getByRole("table", { name: "Offices" })).toBeInTheDocument();
  const offices = screen.getByRole("table", { name: "Offices" });
  expect(within(offices).getAllByText("South Zone").length).toBeGreaterThan(0);
});

test("the directory is read-only", () => {
  resetLocation("/directory");
  render(<App />);

  const buttons = within(screen.getByRole("main")).queryAllByRole("button");
  expect(buttons).toHaveLength(0);
});

test("the header nav links to the directory and marks it current", () => {
  resetLocation("/directory");
  render(<App />);

  expect(screen.getByRole("link", { name: "Directory" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
