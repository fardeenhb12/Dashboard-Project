import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test } from "vitest";
import App from "../App";
import { resetLocation } from "../app/location";
import { createMockOfficeRepository } from "../data/officeRepository";
import type {
  OfficeDashboardRepository,
  OfficeSnapshot,
} from "../domain/officeDashboard";

const NOW = new Date("2026-12-09T12:00:00Z");
const now = () => NOW;
const base = createMockOfficeRepository({ now: NOW });
function renderOffice(path = "/zone?office=zone-north", repository = base) {
  resetLocation(path);
  return render(<App officeRepository={repository} now={now} />);
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("office dashboards", () => {
  beforeEach(() => resetLocation("/"));

  test("Zone exposes scoped cards, branch demand, replenishment and incoming deliveries", async () => {
    renderOffice();
    expect(
      screen.getByRole("heading", { level: 1, name: "Zone dashboard" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Office")).toHaveValue("zone-north");
    expect(screen.queryByLabelText("Zone")).not.toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: /^Pending branch requests/ }),
    ).toHaveTextContent("4");
    expect(screen.getByRole("link", { name: /^Available stock/ })).toHaveTextContent(
      "20",
    );
    expect(
      screen.getByRole("link", { name: /^Overdue incoming deliveries/ }),
    ).toHaveTextContent("1");
    expect(
      screen.getByRole("link", { name: /^Pending branch requests/ }),
    ).toHaveAccessibleName(/North Zone/);
    expect(
      screen.getByRole("heading", { name: "Recent branch requests" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "My replenishment requests" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Incoming deliveries" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Synthetic data · not access control/)).toBeInTheDocument();
    expect(screen.queryByText(/South Branch/)).not.toBeInTheDocument();
    const rail = screen.getByRole("complementary");
    const requestTable = screen.getByRole("table", { name: "Recent branch requests" });
    expect(
      rail.compareDocumentPosition(requestTable) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("Branch with stock tracking off hides all stock surfaces and shows request statuses and its parent", async () => {
    renderOffice("/branch?office=branch-south-1&stock=off");
    expect(
      await screen.findByRole("link", { name: /^My pending requests/ }),
    ).toHaveTextContent("2");
    expect(
      screen.getByRole("link", { name: /^My pending requests/ }),
    ).toHaveAccessibleName(/South Branch 1/);
    expect(
      within(screen.getByRole("list", { name: "Key indicators" })).getAllByRole(
        "listitem",
      ),
    ).toHaveLength(4);
    expect(
      screen.queryByRole("link", { name: /^Available stock/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Low stock" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Recent transactions" }),
    ).not.toBeInTheDocument();
    const requests = screen.getByRole("table", { name: "My recent requests" });
    expect(within(requests).getByText("Rejected")).toBeInTheDocument();
    expect(within(requests).getByText("Cancelled")).toBeInTheDocument();
    expect(within(requests).getByText("Partially Received")).toBeInTheDocument();
    expect(screen.getByText(/Requests go to South Zone/)).toBeInTheDocument();
    expect(
      within(screen.getByRole("main")).queryByText(/North Branch/),
    ).not.toBeInTheDocument();
  });

  test("branch-stock demo toggle adds only local balances and ledger and persists through drills", async () => {
    renderOffice("/branch?office=branch-north-1&stock=off");
    await screen.findByRole("link", { name: /^My pending requests/ });
    expect(
      screen.queryByRole("link", { name: /^Available stock/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Track branch stock (demo)"));
    expect(
      await screen.findByRole("link", { name: /^Available stock/ }),
    ).toHaveTextContent("32");
    expect(
      screen.getByRole("heading", { name: "Recent transactions" }),
    ).toBeInTheDocument();
    expect(window.location.search).toContain("stock=on");
    fireEvent.click(screen.getByRole("link", { name: /^Available stock/ }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Inventory" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Branch · North Branch 1")).toBeInTheDocument();
    expect(
      await screen.findByRole("table", { name: "Stationery inventory" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to dashboard" })).toHaveAttribute(
      "href",
      "/branch?office=branch-north-1&range=7&stock=on",
    );
    fireEvent.click(screen.getByRole("link", { name: "Back to dashboard" }));
    expect(
      await screen.findByRole("link", { name: /^Available stock/ }),
    ).toHaveTextContent("32");
    expect(screen.getByLabelText("Track branch stock (demo)")).toBeChecked();
  });

  test("demo role/office switches push history, and back restores the prior office", async () => {
    renderOffice("/");
    fireEvent.change(screen.getByLabelText("Demo view"), { target: { value: "zone" } });
    await screen.findByRole("link", { name: /^Pending branch requests/ });
    fireEvent.change(screen.getByLabelText("Office"), {
      target: { value: "zone-south" },
    });
    await waitFor(() =>
      expect(screen.getByRole("link", { name: /^Available stock/ })).toHaveTextContent(
        "54",
      ),
    );
    act(() => window.history.back());
    await waitFor(() =>
      expect(screen.getByLabelText("Office")).toHaveValue("zone-north"),
    );
    expect(
      await screen.findByRole("link", { name: /^Available stock/ }),
    ).toHaveTextContent("20");
    fireEvent.change(screen.getByLabelText("Demo view"), { target: { value: "branch" } });
    expect(
      screen.getByRole("heading", { level: 1, name: "Branch dashboard" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("link", { name: /^My pending requests/ }),
    ).toHaveTextContent("2");
    fireEvent.change(screen.getByLabelText("Demo view"), { target: { value: "admin" } });
    expect(
      screen.getByRole("heading", { level: 1, name: "Admin dashboard" }),
    ).toBeInTheDocument();
  });

  test("date filters change recent requests, not cards, and preserve office and Custom dates", async () => {
    renderOffice("/zone?office=zone-south&range=7");
    await screen.findByRole("link", { name: /^Pending branch requests/ });
    expect(
      within(screen.getByRole("table", { name: "Recent branch requests" })).queryByRole(
        "link",
        { name: "REQ-SOUTH-1-001" },
      ),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Date range"), { target: { value: "30" } });
    const requests = await screen.findByRole("table", { name: "Recent branch requests" });
    // The 9-day-old Submitted request is outside the top ten, but appears in the oldest-first rail.
    expect(within(requests).getAllByRole("row")).toHaveLength(11);
    expect(
      screen.getByRole("link", { name: /^Pending branch requests/ }),
    ).toHaveTextContent("4");
    expect(window.location.search).toContain("office=zone-south");
    fireEvent.change(screen.getByLabelText("Date range"), {
      target: { value: "custom" },
    });
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-12-01" } });
    await waitFor(() =>
      expect(
        screen.queryByRole("table", { name: "Recent branch requests" }),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("link", { name: /^Pending branch requests/ }),
    ).toHaveTextContent("4");
    expect(window.location.search).toContain("from=2026-12-01&to=2026-12-01");
    expect(
      screen.getByText(/Date range applies to recent requests and transactions only/),
    ).toBeInTheDocument();
  });

  test("every scoped drill carries role, office and date and has a matching return route", async () => {
    renderOffice("/zone?office=zone-south&range=30");
    await screen.findByRole("link", { name: /^Pending branch requests/ });
    for (const link of within(screen.getByRole("main")).getAllByRole("link")) {
      const href = link.getAttribute("href")!;
      const url = new URL(href, "http://localhost");
      expect(["/inventory", "/requests", "/transfers", "/ledger"]).toContain(
        url.pathname,
      );
      expect(url.searchParams.get("office")).toBe("zone-south");
      expect(url.searchParams.get("role")).toBe("zone");
      expect(url.searchParams.get("range")).toBe("30");
    }
    fireEvent.click(screen.getByRole("link", { name: /^Pending branch requests/ }));
    expect(screen.getAllByText(/South Zone/).length).toBeGreaterThan(0);
    expect(screen.getByText(/incoming · \d+ visible/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to dashboard" })).toHaveAttribute(
      "href",
      "/zone?office=zone-south&range=30",
    );
  });

  test("invalid office URL resolves controls, card data and links to the same valid office", async () => {
    renderOffice("/branch?office=zone-south&stock=on");
    expect(
      await screen.findByRole("link", { name: /^Available stock/ }),
    ).toHaveTextContent("32");
    expect(screen.getByLabelText("Office")).toHaveValue("branch-north-1");
    expect(
      screen.getByRole("link", { name: /^Available stock/ }).getAttribute("href"),
    ).toContain("office=branch-north-1");
  });

  test("pending initial load shows four Branch skeletons and loading copy, not empty claims", () => {
    renderOffice("/branch?stock=off", { getSnapshot: () => new Promise(() => {}) });
    expect(screen.getByRole("list", { name: "Key indicators" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getByRole("list", { name: "Key indicators" }).children).toHaveLength(4);
    expect(screen.getByText("Loading requests…")).toBeInTheDocument();
    expect(screen.queryByText("No requests in this date range.")).not.toBeInTheDocument();
    expect(screen.queryByText("No incoming deliveries.")).not.toBeInTheDocument();
  });

  test("empty data shows zero-card links and honest panel empty states", async () => {
    renderOffice(
      "/branch",
      createMockOfficeRepository({
        now: NOW,
        fixture: { items: [], requests: [], deliveries: [], transactions: [] },
      }),
    );
    expect(
      await screen.findByRole("link", { name: /^My pending requests/ }),
    ).toHaveTextContent("No requests waiting");
    expect(screen.getByText("No requests in this date range.")).toBeInTheDocument();
    expect(screen.getByText("No incoming deliveries.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Overdue incoming deliveries/ }),
    ).toHaveTextContent("No overdue incoming deliveries");
  });

  test("partial failure leaves other cards and panels usable; stale data shows local time", async () => {
    renderOffice(
      "/zone",
      createMockOfficeRepository({
        now: NOW,
        failIndicatorId: "lowStock",
        staleMinutes: 20,
      }),
    );
    await screen.findByRole("link", { name: /^Available stock/ });
    expect(screen.getByText("Could not load Low stock. Try again.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "Recent branch requests" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `Updated ${String(new Date(NOW.getTime() - 20 * 60_000).getHours()).padStart(2, "0")}:40`,
      ),
    ).toBeInTheDocument();
  });

  test("whole-view failure announces once and Retry recovers", async () => {
    let failed = true;
    const repository: OfficeDashboardRepository = {
      getSnapshot: (q) =>
        failed ? Promise.reject(new Error("offline")) : base.getSnapshot(q),
    };
    renderOffice("/zone", repository);
    expect(
      await screen.findByText("Could not load the dashboard.", {
        selector: ".error-banner p",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Could not load the dashboard.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    failed = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("link", { name: /^Pending branch requests/ });
    expect(screen.getByRole("status")).toHaveTextContent("Dashboard refreshed");
  });

  test("failed office change clears old office values instead of relabelling them", async () => {
    const repository: OfficeDashboardRepository = {
      getSnapshot: (q) =>
        q.officeId === "zone-south"
          ? Promise.reject(new Error("offline"))
          : base.getSnapshot(q),
    };
    renderOffice("/zone?office=zone-north", repository);
    await screen.findByRole("link", { name: /^Available stock/ });
    fireEvent.change(screen.getByLabelText("Office"), {
      target: { value: "zone-south" },
    });
    await screen.findByText("Could not load the dashboard.", {
      selector: ".error-banner p",
    });
    expect(
      screen.queryByRole("link", { name: /^Available stock/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  test("late response from previous office cannot overwrite the current office", async () => {
    const old = deferred<OfficeSnapshot>();
    let oldQuery: Parameters<OfficeDashboardRepository["getSnapshot"]>[0] | undefined;
    const repository: OfficeDashboardRepository = {
      getSnapshot: (q) => {
        if (q.officeId === "zone-north") {
          oldQuery = q;
          return old.promise;
        }
        return base.getSnapshot(q);
      },
    };
    renderOffice("/zone?office=zone-north", repository);
    fireEvent.change(screen.getByLabelText("Office"), {
      target: { value: "zone-south" },
    });
    expect(
      await screen.findByRole("link", { name: /^Available stock/ }),
    ).toHaveTextContent("54");
    await act(async () => old.resolve(await base.getSnapshot(oldQuery!)));
    expect(screen.getByRole("link", { name: /^Available stock/ })).toHaveTextContent(
      "54",
    );
    expect(screen.getByRole("link", { name: /^Available stock/ })).toHaveAccessibleName(
      /South Zone/,
    );
  });

  test("same-view failed refresh keeps data and focus refresh subsequently recovers", async () => {
    let failed = false;
    const repository: OfficeDashboardRepository = {
      getSnapshot: (q) =>
        failed ? Promise.reject(new Error("offline")) : base.getSnapshot(q),
    };
    renderOffice("/zone", repository);
    await screen.findByRole("link", { name: /^Available stock/ });
    failed = true;
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await screen.findByText("Could not load the dashboard.", {
      selector: ".error-banner p",
    });
    expect(screen.getByRole("link", { name: /^Available stock/ })).toHaveTextContent(
      "20",
    );
    failed = false;
    fireEvent(window, new Event("focus"));
    await waitFor(() =>
      expect(
        screen.queryByText("Could not load the dashboard.", {
          selector: ".error-banner p",
        }),
      ).not.toBeInTheDocument(),
    );
  });

  test("stock-off deep linked placeholder exposes no balance and returns stock-off", () => {
    renderOffice("/inventory?role=branch&office=branch-south-2&stock=off");
    expect(screen.getByText(/Branch stock tracking is off/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to dashboard" })).toHaveAttribute(
      "href",
      "/branch?office=branch-south-2&range=7",
    );
  });

  test("Refresh advances a rolling date window instead of reusing mount-time dates", async () => {
    let clock = NOW;
    resetLocation("/branch?office=branch-north-1&range=7");
    render(<App officeRepository={base} now={() => clock} />);
    await screen.findByRole("table", { name: "My recent requests" });
    clock = new Date("2026-12-19T12:00:00Z");
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("table", { name: "My recent requests" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: /^My pending requests/ })).toHaveTextContent(
      "2",
    );
  });
  test("partial errors are announced once and an unsuccessful Retry never announces success", async () => {
    renderOffice(
      "/zone",
      createMockOfficeRepository({ now: NOW, failIndicatorId: "lowStock" }),
    );
    await screen.findByRole("link", { name: /^Available stock/ });
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Some dashboard indicators could not load.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(status).toBeEmptyDOMElement();
    await waitFor(() =>
      expect(status).toHaveTextContent("Some dashboard indicators could not load."),
    );
    expect(status).not.toHaveTextContent("Dashboard refreshed");
    expect(screen.getByRole("link", { name: /^Available stock/ })).toHaveTextContent(
      "20",
    );
  });
});
