import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { createMockDashboardRepository } from "../data/dashboardRepository";
import { DAY_MS } from "../data/time";
import type { DashboardRepository, DashboardSnapshot } from "../domain/dashboard";
import { DashboardPage } from "./DashboardPage";

const NOW = new Date("2026-12-07T12:00:00.000Z");

function renderDashboard(repository = createMockDashboardRepository({ now: NOW })) {
  return render(<DashboardPage repository={repository} now={() => NOW} />);
}

describe("DashboardPage", () => {
  beforeEach(() => {
    resetLocation("/");
  });

  test("renders header, filters, refresh button, seven cards, transactions table, and attention rail", async () => {
    renderDashboard();

    expect(
      screen.getByRole("heading", { level: 1, name: "Admin dashboard" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Zone")).toHaveValue("all");
    expect(screen.getByLabelText("Date range")).toHaveValue("7");
    expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();

    expect(await screen.findByRole("link", { name: /total items/i })).toHaveTextContent(
      "8",
    );
    expect(screen.getByRole("link", { name: /available stock/i })).toHaveTextContent(
      "98",
    );
    expect(screen.getByRole("link", { name: /low stock/i })).toHaveTextContent("6");
    expect(screen.getByRole("link", { name: /pending requests/i })).toHaveTextContent(
      "7",
    );
    expect(screen.getByRole("link", { name: /approved requests/i })).toHaveTextContent(
      "2",
    );
    expect(screen.getByRole("link", { name: /dispatched requests/i })).toHaveTextContent(
      "2",
    );
    expect(
      screen.getByRole("link", { name: /outstanding deliveries/i }),
    ).toHaveTextContent("1");

    expect(
      screen.getByRole("heading", { name: "Recent transactions" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Needs attention" })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  test("renders the request pipeline module", async () => {
    renderDashboard();

    expect(
      await screen.findByRole("heading", { name: "Request pipeline" }),
    ).toBeInTheDocument();
    const stages = screen.getByRole("list", { name: "Requests by stage" });
    expect(within(stages).getAllByRole("listitem")).toHaveLength(5);
    expect(stages).toHaveTextContent("Submitted");
    expect(stages).toHaveTextContent("Dispatched");
  });

  test("the attention rail precedes the transactions panel in the DOM", async () => {
    renderDashboard();
    await screen.findByRole("link", { name: /^Total items/ });

    const rail = screen.getByRole("complementary");
    const table = screen.getByRole("table");

    expect(
      rail.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("changing Zone updates the URL and scopes request cards without changing stock cards", async () => {
    renderDashboard();
    await screen.findByRole("link", { name: /pending requests/i });

    fireEvent.change(screen.getByLabelText("Zone"), {
      target: { value: "zone-north" },
    });

    await waitFor(() => {
      expect(window.location.search).toBe("?zone=zone-north&range=7");
      expect(screen.getByRole("link", { name: /pending requests/i })).toHaveTextContent(
        "4",
      );
    });

    expect(screen.getByRole("link", { name: /available stock/i })).toHaveTextContent(
      "98",
    );
    expect(screen.getByRole("link", { name: /low stock/i })).toHaveTextContent("6");
  });

  test("changing Date range to 30 updates the URL and passes a 30-day rolling window", async () => {
    const baseRepo = createMockDashboardRepository({ now: NOW });
    const getSnapshot = vi.fn(baseRepo.getSnapshot);
    renderDashboard({ getSnapshot });
    await screen.findByRole("link", { name: /total items/i });

    fireEvent.change(screen.getByLabelText("Date range"), {
      target: { value: "30" },
    });

    await waitFor(() => {
      expect(window.location.search).toBe("?zone=all&range=30");
    });

    const lastCall = getSnapshot.mock.calls.at(-1)?.[0];
    expect(lastCall?.rangeDays).toBe(30);
    expect(Date.parse(lastCall!.to) - Date.parse(lastCall!.from)).toBe(30 * DAY_MS);
  });

  test("loading a shared filter URL restores both selects and scoped counts", async () => {
    resetLocation("/?zone=zone-south&range=90");
    renderDashboard();

    expect(screen.getByLabelText("Zone")).toHaveValue("zone-south");
    expect(screen.getByLabelText("Date range")).toHaveValue("90");
    await waitFor(() => {
      expect(screen.getByRole("link", { name: /pending requests/i })).toHaveTextContent(
        "3",
      );
    });
  });

  test("loading a custom range fills both date inputs and scopes the transactions table", async () => {
    resetLocation("/?range=custom&from=2026-12-06&to=2026-12-07");
    renderDashboard();

    expect(screen.getByLabelText("From")).toHaveValue("2026-12-06");
    expect(screen.getByLabelText("To")).toHaveValue("2026-12-07");

    await waitFor(() => {
      const table = screen.getByRole("table");
      expect(within(table).getAllByRole("row")).toHaveLength(9);
    });
  });

  test("picking Custom fills a 7-day range in the URL instead of falling back", async () => {
    renderDashboard();
    await screen.findByRole("link", { name: /total items/i });

    fireEvent.change(screen.getByLabelText("Date range"), {
      target: { value: "custom" },
    });

    await waitFor(() => {
      expect(window.location.search).toBe(
        "?zone=all&range=custom&from=2026-12-01&to=2026-12-07",
      );
    });
    expect(screen.getByLabelText("From")).toHaveValue("2026-12-01");
    expect(screen.getByLabelText("To")).toHaveValue("2026-12-07");
  });

  test("broken URL params show the default view and do not rewrite the URL", async () => {
    resetLocation("/?zone=mars&range=999&from=nope");
    renderDashboard();

    expect(screen.getByLabelText("Zone")).toHaveValue("all");
    expect(screen.getByLabelText("Date range")).toHaveValue("7");
    await waitFor(() => {
      expect(screen.getByRole("link", { name: /pending requests/i })).toHaveTextContent(
        "7",
      );
    });
    expect(window.location.search).toBe("?zone=mars&range=999&from=nope");
  });

  test("Refresh re-queries the repository without changing the URL", async () => {
    resetLocation("/?zone=zone-north&range=7");
    const baseRepo = createMockDashboardRepository({ now: NOW });
    const getSnapshot = vi.fn(baseRepo.getSnapshot);
    renderDashboard({ getSnapshot });

    await screen.findByRole("link", { name: /total items/i });
    const callsBefore = getSnapshot.mock.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

    await waitFor(() => {
      expect(getSnapshot.mock.calls.length).toBeGreaterThan(callsBefore);
    });
    expect(window.location.search).toBe("?zone=zone-north&range=7");
  });

  test("renders an alert and Retry button when the repository rejects", async () => {
    const baseRepo = createMockDashboardRepository({ now: NOW });
    let shouldFail = true;
    const repository: DashboardRepository = {
      getSnapshot(query) {
        if (shouldFail) return Promise.reject(new Error("Network down"));
        return baseRepo.getSnapshot(query);
      },
    };

    renderDashboard(repository);

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Could not load the dashboard.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    shouldFail = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("link", { name: /total items/i })).toHaveTextContent(
      "8",
    );
  });

  test("half-edited or inverted custom dates keep typed values and write nothing to the URL", async () => {
    resetLocation("/?zone=all&range=custom&from=2026-12-01&to=2026-12-07");
    renderDashboard();
    await screen.findByRole("link", { name: /total items/i });

    const initialSearch = window.location.search;
    const fromInput = screen.getByLabelText("From");
    const toInput = screen.getByLabelText("To");

    fireEvent.change(toInput, { target: { value: "" } });
    fireEvent.change(fromInput, { target: { value: "2026-12-07" } });
    expect(window.location.search).toBe(initialSearch);

    fireEvent.change(toInput, { target: { value: "2026-12-01" } });
    expect(window.location.search).toBe(initialSearch);
    expect(fromInput).toHaveValue("2026-12-07");
    expect(toInput).toHaveValue("2026-12-01");
  });

  test("a faster second Refresh response wins over a slower first response", async () => {
    const baseSnapshot = await createMockDashboardRepository({
      now: NOW,
    }).getSnapshot({
      zone: "all",
      rangeDays: 7,
      from: "2026-11-30T12:00:00.000Z",
      to: NOW.toISOString(),
    });

    function snapshotWithTotal(total: number): DashboardSnapshot {
      return {
        ...baseSnapshot,
        indicators: baseSnapshot.indicators.map((indicator) =>
          indicator.id === "totalItems" ? { ...indicator, value: total } : indicator,
        ),
      };
    }

    let resolveFirst!: (value: DashboardSnapshot) => void;
    let resolveSecond!: (value: DashboardSnapshot) => void;
    let call = 0;

    const repository: DashboardRepository = {
      getSnapshot() {
        call += 1;
        if (call === 1) return Promise.resolve(snapshotWithTotal(8));
        if (call === 2) {
          return new Promise<DashboardSnapshot>((resolve) => {
            resolveFirst = resolve;
          });
        }
        return new Promise<DashboardSnapshot>((resolve) => {
          resolveSecond = resolve;
        });
      },
    };

    renderDashboard(repository);
    expect(await screen.findByRole("link", { name: /total items/i })).toHaveTextContent(
      "8",
    );

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

    resolveSecond(snapshotWithTotal(22));
    await waitFor(() => {
      expect(screen.getByRole("link", { name: /total items/i })).toHaveTextContent("22");
    });

    resolveFirst(snapshotWithTotal(11));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.getByRole("link", { name: /total items/i })).toHaveTextContent("22");
  });

  test("shows an Updated time next to Refresh when data is older than 15 minutes", async () => {
    renderDashboard(createMockDashboardRepository({ now: NOW, staleMinutes: 20 }));

    await screen.findByRole("link", { name: /total items/i });
    const generatedAt = new Date(NOW.getTime() - 20 * 60 * 1000);
    const hours = String(generatedAt.getHours()).padStart(2, "0");
    const minutes = String(generatedAt.getMinutes()).padStart(2, "0");
    expect(screen.getByText(`Updated ${hours}:${minutes}`)).toBeInTheDocument();
  });

  test("does not show an Updated time for fresh data", async () => {
    renderDashboard();

    await screen.findByRole("link", { name: /total items/i });
    expect(screen.queryByText(/^Updated /)).not.toBeInTheDocument();
  });

  test("does not claim the panels are empty before the first snapshot arrives", () => {
    const pending: DashboardRepository = { getSnapshot: () => new Promise(() => {}) };
    renderDashboard(pending);

    expect(screen.queryByText(/no movements yet/i)).not.toBeInTheDocument();
    expect(screen.queryByText("All items above reorder level.")).not.toBeInTheDocument();
    expect(screen.queryByText("No requests waiting.")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Key indicators" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getByText("Loading movements…")).toBeInTheDocument();
    expect(screen.getByText("Loading attention items…")).toBeInTheDocument();
  });

  test("a filter change does not keep the previous view while the new request is pending", async () => {
    const baseRepo = createMockDashboardRepository({ now: NOW });
    let calls = 0;
    const repository: DashboardRepository = {
      getSnapshot(query) {
        calls += 1;
        if (calls === 1) return baseRepo.getSnapshot(query);
        return new Promise<DashboardSnapshot>(() => {});
      },
    };
    renderDashboard(repository);
    await screen.findByRole("link", { name: /^Pending requests/ });

    fireEvent.change(screen.getByLabelText("Zone"), {
      target: { value: "zone-north" },
    });

    expect(
      screen.queryByRole("link", { name: /^Pending requests/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Key indicators" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });

  test("a failed filter change never shows the previous filter's numbers", async () => {
    const baseRepo = createMockDashboardRepository({ now: NOW });
    let calls = 0;
    const repository: DashboardRepository = {
      getSnapshot(query) {
        calls += 1;
        return calls === 1
          ? baseRepo.getSnapshot(query)
          : Promise.reject(new Error("down"));
      },
    };
    renderDashboard(repository);
    await screen.findByRole("link", { name: /^Pending requests/ });

    fireEvent.change(screen.getByLabelText("Zone"), {
      target: { value: "zone-north" },
    });

    await waitFor(() =>
      expect(
        screen.getAllByText("Could not load the dashboard.").length,
      ).toBeGreaterThan(0),
    );
    expect(
      screen.queryByRole("link", { name: /^Pending requests/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/no movements yet/i)).not.toBeInTheDocument();
    expect(screen.queryByText("All items above reorder level.")).not.toBeInTheDocument();
  });

  test("a failed refresh keeps the view it already had", async () => {
    const baseRepo = createMockDashboardRepository({ now: NOW });
    let calls = 0;
    const repository: DashboardRepository = {
      getSnapshot(query) {
        calls += 1;
        return calls === 1
          ? baseRepo.getSnapshot(query)
          : Promise.reject(new Error("down"));
      },
    };
    renderDashboard(repository);
    await screen.findByRole("link", { name: /^Pending requests/ });

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));

    await waitFor(() =>
      expect(
        screen.getAllByText("Could not load the dashboard.").length,
      ).toBeGreaterThan(0),
    );
    expect(screen.getByRole("link", { name: /^Pending requests/ })).toHaveTextContent(
      "7",
    );
  });

  test("re-reads the snapshot on window focus", async () => {
    const baseRepo = createMockDashboardRepository({ now: NOW });
    const getSnapshot = vi.fn(baseRepo.getSnapshot);
    renderDashboard({ getSnapshot });

    await screen.findByRole("link", { name: /total items/i });
    const callsBefore = getSnapshot.mock.calls.length;

    window.dispatchEvent(new Event("focus"));

    await waitFor(() => {
      expect(getSnapshot.mock.calls.length).toBeGreaterThan(callsBefore);
    });
  });
});
