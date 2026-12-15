import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import App from "../App";
import { resetLocation } from "../app/location";
import { actorsForOffice, defaultActorId } from "../data/actors";
import { DEMO_ACTOR_STORAGE_KEY, setCurrentActorId } from "../app/demoSession";

beforeEach(() => {
  window.localStorage.clear();
  resetLocation("/");
});

test("labels the demo selector as not access control", () => {
  render(<App />);
  expect(
    screen.getByText("Demo view · Synthetic data · not access control"),
  ).toBeInTheDocument();
});

test("offers the admin actors and remembers the choice", () => {
  render(<App />);
  const select = screen.getByLabelText("Demo actor");
  expect(select).toHaveValue(defaultActorId("admin"));

  const second = actorsForOffice("admin")[1];
  fireEvent.change(select, { target: { value: second.id } });

  expect(window.localStorage.getItem(DEMO_ACTOR_STORAGE_KEY)).toBe(second.id);
  expect(select).toHaveValue(second.id);
});

test("offers only that office's actors on a zone dashboard", () => {
  resetLocation("/zone?office=zone-north");
  render(<App />);
  const select = screen.getByLabelText("Demo actor");
  expect(select).toHaveValue(defaultActorId("zone-north"));
  expect(screen.queryByText(new RegExp(defaultActorId("admin")))).toBeNull();
});

test("reset clears the chosen actor", () => {
  setCurrentActorId(defaultActorId("admin"));
  render(<App />);

  fireEvent.click(screen.getByRole("button", { name: /reset demo data/i }));

  expect(window.localStorage.getItem(DEMO_ACTOR_STORAGE_KEY)).toBeNull();
});

test("switching the demo actor immediately re-renders role-gated pages", () => {
  resetLocation("/catalog");
  render(<App />);

  expect(
    screen.getByText(/only an admin inventory manager can change the catalog/i),
  ).toBeInTheDocument();

  const invManager = actorsForOffice("admin").find(
    (actor) => actor.role === "admin_inv_manager",
  );
  if (!invManager) throw new Error("Expected admin_inv_manager fixture");

  fireEvent.change(screen.getByLabelText("Demo actor"), {
    target: { value: invManager.id },
  });

  expect(screen.getByRole("heading", { name: "New item" })).toBeInTheDocument();
});

test("reset demo data immediately resets active page state in place", () => {
  const sysAdmin = actorsForOffice("admin").find((actor) => actor.role === "sys_admin");
  if (!sysAdmin) throw new Error("Expected sys_admin fixture");

  setCurrentActorId(sysAdmin.id);
  resetLocation("/settings");
  render(<App />);

  const stockCounts = screen.getByLabelText(/q-07 · stock counts/i);
  expect(stockCounts).not.toBeChecked();
  fireEvent.click(stockCounts);
  expect(stockCounts).toBeChecked();

  fireEvent.click(screen.getByRole("button", { name: /reset demo data/i }));

  expect(window.localStorage.getItem(DEMO_ACTOR_STORAGE_KEY)).toBeNull();
  expect(
    screen.getByText(/only a system administrator can change settings/i),
  ).toBeInTheDocument();
});
