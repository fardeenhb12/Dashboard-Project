import { beforeEach, describe, expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import App from "../App";
import { isListRoute, LIST_ROUTES } from "../app/listRoutes";
import { resetLocation } from "../app/location";

describe("App routes", () => {
  beforeEach(() => {
    resetLocation("/");
  });

  test("the placeholder list routes render heading, empty state, zone label, and return link", () => {
    const routes = Object.entries(LIST_ROUTES).filter(
      ([route]) => route !== "/inventory",
    );
    expect(routes).toHaveLength(3);

    for (const [route, meta] of routes) {
      resetLocation(`${route}?status=low&zone=zone-north&range=30`);
      const { unmount } = render(<App />);

      expect(
        screen.getByRole("heading", { level: 1, name: meta.title }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/nothing to show for this view yet\./i),
      ).toBeInTheDocument();
      expect(screen.getByText(/north zone/i)).toBeInTheDocument();

      const backLink = screen.getByRole("link", { name: /back to dashboard/i });
      expect(backLink).toHaveAttribute("href", "/?zone=zone-north&range=30");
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
