import { beforeEach, describe, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import App from "../App";
import { isListRoute } from "../app/listRoutes";
import { resetLocation } from "../app/location";

describe("App routes", () => {
  beforeEach(() => {
    resetLocation("/");
  });

  test("the list routes render real screens, not placeholders", () => {
    const routes: Array<[string, string]> = [
      ["/requests", "Requests"],
      ["/transfers", "Transfers"],
      ["/ledger", "Stock ledger"],
    ];

    for (const [route, heading] of routes) {
      resetLocation(route);
      const { unmount } = render(<App />);
      expect(screen.getByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
      expect(screen.queryByText(/nothing to show for this view yet/i)).toBeNull();
      unmount();
    }
  });

  test("/inventory renders the real catalog instead of the placeholder", async () => {
    resetLocation("/inventory");
    render(<App />);

    expect(
      await screen.findByRole("table", { name: "Stationery inventory" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/nothing to show for this view yet/i),
    ).not.toBeInTheDocument();
  });

  test("every anchor on the dashboard points to one of the four list routes", async () => {
    render(<App />);
    await screen.findByRole("link", { name: /total items/i });

    const links = within(screen.getByRole("main")).getAllByRole("link");
    expect(links.length).toBeGreaterThan(0);

    for (const link of links) {
      const href = link.getAttribute("href") ?? "";
      const pathname = href.split("?")[0];
      expect(isListRoute(pathname)).toBe(true);
    }

    for (const link of links) {
      const href = link.getAttribute("href") ?? "/";
      resetLocation(href);
      const { unmount } = render(<App />);
      expect(screen.queryByText(/page not found/i)).not.toBeInTheDocument();
      unmount();
    }
  });

  test("unknown path renders Page not found and a link home", () => {
    resetLocation("/nope");
    render(<App />);

    expect(
      screen.getByRole("heading", { level: 1, name: /page not found/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to dashboard/i })).toHaveAttribute(
      "href",
      "/",
    );
  });
});
