import { describe, expect, test } from "vitest";
import { DEFAULT_FILTERS, parseFilters } from "./dashboardFilters";
import { officeHref, officeDashboardHref, contextFromLocation } from "./officeView";
import { resolveOfficeContext } from "../data/offices";

describe("office view URLs", () => {
  test("mismatched and unknown offices resolve to the selected role, never all offices", () => {
    expect(resolveOfficeContext("zone", "branch-south-1")).toEqual({
      role: "zone",
      officeId: "zone-north",
      branchStockTracking: false,
    });
    expect(resolveOfficeContext("branch", "unknown", true).officeId).toBe(
      "branch-north-1",
    );
    expect(resolveOfficeContext("zone", "zone-south", true).branchStockTracking).toBe(
      false,
    );
    expect(() => resolveOfficeContext("admin" as "zone", "zone-north")).toThrow();
  });

  test("pathname selects role on dashboards; lists restore explicit context", () => {
    expect(contextFromLocation("/zone", "?office=zone-south&role=branch")).toEqual({
      role: "zone",
      officeId: "zone-south",
      branchStockTracking: false,
    });
    expect(
      contextFromLocation("/requests", "?role=branch&office=branch-south-2&stock=on"),
    ).toEqual({ role: "branch", officeId: "branch-south-2", branchStockTracking: true });
    expect(contextFromLocation("/", "?role=branch")).toBeNull();
    expect(contextFromLocation("/requests", "?role=invalid")).toBeNull();
  });

  test("the saved Q-01 setting seeds branch views, and the URL still wins", () => {
    window.localStorage.setItem(
      "stationery.settings.v1",
      JSON.stringify({ settings: { branchStockTracking: true } }),
    );
    expect(
      contextFromLocation("/branch", "?office=branch-south-2")?.branchStockTracking,
    ).toBe(true);
    expect(
      contextFromLocation("/branch", "?office=branch-south-2&stock=off")
        ?.branchStockTracking,
    ).toBe(false);
    window.localStorage.removeItem("stationery.settings.v1");
  });

  test("drills and return URLs preserve office, Custom dates and stock flag", () => {
    const context = resolveOfficeContext("branch", "branch-south-2", true);
    const filters = {
      ...DEFAULT_FILTERS,
      range: "custom" as const,
      from: "2026-12-01",
      to: "2026-12-07",
    };
    const href = officeHref("/requests", context, filters, {
      q: "BR & 7",
      status: "pending",
    });
    const url = new URL(href, "http://localhost");
    expect(url.pathname).toBe("/requests");
    expect(url.searchParams.get("q")).toBe("BR & 7");
    expect(url.searchParams.get("role")).toBe("branch");
    expect(url.searchParams.get("office")).toBe("branch-south-2");
    expect(url.searchParams.get("stock")).toBe("on");
    expect(parseFilters(url.search).from).toBe("2026-12-01");
    expect(officeDashboardHref(context, filters)).toBe(
      "/branch?office=branch-south-2&range=custom&from=2026-12-01&to=2026-12-07&stock=on",
    );
    expect(
      officeHref("/inventory", resolveOfficeContext("zone", "bad"), DEFAULT_FILTERS),
    ).toBe("/inventory?role=zone&office=zone-north&range=7");
  });
});
