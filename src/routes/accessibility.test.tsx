import { beforeEach, describe, expect, test } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { createMockDashboardRepository } from "../data/dashboardRepository";
import type { DashboardRepository } from "../domain/dashboard";
import { DashboardPage } from "./DashboardPage";

const NOW = new Date("2026-12-07T12:00:00.000Z");

function renderDashboard(
  repository: DashboardRepository = createMockDashboardRepository({ now: NOW }),
) {
  return render(<DashboardPage repository={repository} now={() => NOW} />);
}

describe("dashboard accessibility", () => {
  beforeEach(() => {
    resetLocation("/");
  });

  test("zone-scoped cards name the active zone; central stock cards do not", async () => {
    resetLocation("/?zone=zone-north&range=7");
    renderDashboard();

    expect(
      await screen.findByRole("link", {
        name: /^Pending requests, 4 requests.*North Zone/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Outstanding deliveries.*North Zone/ }),
    ).toBeInTheDocument();
    expect(
      screen
        .getByRole("link", { name: /^Low stock, 6 items/ })
        .getAttribute("aria-label"),
    ).not.toMatch(/North Zone/);
    expect(
      screen.getByRole("link", { name: /^Available stock/ }).getAttribute("aria-label"),
    ).not.toMatch(/North Zone/);
  });

  test("with all zones the card names carry no zone suffix", async () => {
    renderDashboard();
    const link = await screen.findByRole("link", { name: /^Pending requests/ });
    expect(link.getAttribute("aria-label")).not.toMatch(/zone/i);
  });

  test("a polite live region announces a refresh", async () => {
    renderDashboard();
    await screen.findByRole("link", { name: /^Total items/ });

    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toBeEmptyDOMElement();

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

    await waitFor(() => expect(region).toHaveTextContent("Dashboard refreshed"));
  });

  test("the live region carries the failure message", async () => {
    const repository: DashboardRepository = {
      getSnapshot: () => Promise.reject(new Error("down")),
    };
    renderDashboard(repository);

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Could not load the dashboard.",
      ),
    );
  });

  test("warning and critical cards say so in words", async () => {
    renderDashboard();
    const low = await screen.findByRole("link", { name: /^Low stock/ });
    expect(low).toHaveTextContent("Urgent");
    expect(screen.getByRole("link", { name: /^Pending requests/ })).toHaveTextContent(
      "Needs attention",
    );
  });
});
