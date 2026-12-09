import { beforeEach, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "./App";
import { resetLocation } from "./app/location";

beforeEach(() => {
  resetLocation("/");
});

test("renders the admin dashboard heading", () => {
  render(<App />);
  expect(
    screen.getByRole("heading", { level: 1, name: /admin dashboard/i }),
  ).toBeInTheDocument();
});
