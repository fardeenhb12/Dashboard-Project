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
