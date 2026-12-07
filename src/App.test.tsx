import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "./App";

test("renders the project name", () => {
  render(<App />);
  expect(
    screen.getByRole("heading", { name: /stationery dashboard/i }),
  ).toBeInTheDocument();
});
