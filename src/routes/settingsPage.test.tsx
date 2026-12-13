import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import App from "../App";
import { resetLocation } from "../app/location";
import { DEFAULT_SETTINGS_STORAGE_KEY } from "../data/settingsStore";

const SYS_ADMIN = "sys_admin-admin-1";

beforeEach(() => {
  window.localStorage.clear();
});

test("only a System Administrator sees the toggles", () => {
  resetLocation("/settings");
  render(<App />);

  expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
  expect(
    screen.getByText(/Only a System Administrator can change settings/),
  ).toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).toBeNull();
});

test("the Q-01 toggle states its effect and persists", () => {
  window.localStorage.setItem("stationery.demoActor.v1", SYS_ADMIN);
  resetLocation("/settings");
  render(<App />);

  const toggle = screen.getByRole("checkbox", { name: /Q-01/ });
  expect(toggle).toBeChecked();
  expect(
    screen.getByText(/On: a branch records a receipt balance/),
  ).toBeInTheDocument();

  fireEvent.click(toggle);

  expect(toggle).not.toBeChecked();
  expect(
    JSON.parse(window.localStorage.getItem(DEFAULT_SETTINGS_STORAGE_KEY) ?? "{}"),
  ).toEqual({
    settings: {
      branchStockTracking: false,
      stockCounts: false,
      emailNotifications: false,
    },
  });
});

test("the email toggle is live and states its effect", () => {
  window.localStorage.setItem("stationery.demoActor.v1", SYS_ADMIN);
  resetLocation("/settings");
  render(<App />);

  const toggle = screen.getByRole("checkbox", { name: /Email notifications/ });
  expect(toggle).not.toBeChecked();
  expect(
    screen.getByText(/On: every in-app notice is also sent through the mock transport/),
  ).toBeInTheDocument();

  fireEvent.click(toggle);

  expect(toggle).toBeChecked();
  expect(
    JSON.parse(window.localStorage.getItem(DEFAULT_SETTINGS_STORAGE_KEY) ?? "{}"),
  ).toEqual({
    settings: {
      branchStockTracking: true,
      stockCounts: false,
      emailNotifications: true,
    },
  });
});

test("the Q-07 stock-count toggle is live and states its effect", () => {
  window.localStorage.setItem("stationery.demoActor.v1", SYS_ADMIN);
  resetLocation("/settings");
  render(<App />);

  const toggle = screen.getByRole("checkbox", { name: /Q-07/ });
  expect(toggle).not.toBeChecked();
  expect(
    screen.getByText(/On: completing a count posts a reasoned adjustment/),
  ).toBeInTheDocument();

  fireEvent.click(toggle);

  expect(toggle).toBeChecked();
  expect(
    JSON.parse(window.localStorage.getItem(DEFAULT_SETTINGS_STORAGE_KEY) ?? "{}"),
  ).toEqual({
    settings: {
      branchStockTracking: true,
      stockCounts: true,
      emailNotifications: false,
    },
  });
});

test("decided policies name their effect", () => {
  window.localStorage.setItem("stationery.demoActor.v1", SYS_ADMIN);
  resetLocation("/settings");
  render(<App />);

  const decided = screen.getByRole("table", { name: "Decided policies" });
  expect(within(decided).getByText("Q-08")).toBeInTheDocument();
  expect(within(decided).getByText(/One unit per item/)).toBeInTheDocument();
  expect(within(decided).getByText("Q-02")).toBeInTheDocument();
});

test("the header nav links to settings and marks it current", () => {
  window.localStorage.setItem("stationery.demoActor.v1", SYS_ADMIN);
  resetLocation("/settings");
  render(<App />);

  expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
