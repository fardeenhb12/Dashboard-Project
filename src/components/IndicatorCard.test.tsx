import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DEFAULT_FILTERS } from "../app/dashboardFilters";
import { INDICATOR_LABELS } from "../app/dashboardView";
import type {
  IndicatorId,
  IndicatorResult,
  IndicatorValue,
} from "../domain/dashboard";
import { IndicatorCard } from "./IndicatorCard";

const filters = DEFAULT_FILTERS;

function value(
  id: IndicatorId,
  amount: number,
  status: IndicatorValue["status"] = "ok",
): IndicatorValue {
  return { id, value: amount, status };
}

function renderCard(
  id: IndicatorId,
  result: IndicatorResult,
  onRetry = vi.fn(),
) {
  return render(
    <IndicatorCard
      id={id}
      result={result}
      filters={filters}
      onRetry={onRetry}
    />,
  );
}

describe("IndicatorCard", () => {
  test("a value card reads as one string with its label, value, and unit", () => {
    renderCard("lowStock", value("lowStock", 6));

    expect(
      screen.getByRole("link", { name: "Low stock, 6 items" }),
    ).toBeInTheDocument();
  });

  test("a zero value renders the card's own empty sentence, not a bare 0", () => {
    const emptyCopy: Record<IndicatorId, string> = {
      totalItems: "No items in catalog",
      availableStock: "No stock recorded",
      lowStock: "All items above reorder level",
      pendingRequests: "No requests waiting",
      approvedRequests: "Nothing approved awaiting dispatch",
      dispatchedRequests: "No stock in transit",
      outstandingDeliveries: "All deliveries received",
    };

    for (const id of Object.keys(emptyCopy) as IndicatorId[]) {
      const { unmount } = renderCard(id, value(id, 0));
      expect(
        screen.getByRole("link", {
          name: `${INDICATOR_LABELS[id]}, ${emptyCopy[id]}`,
        }),
      ).toHaveTextContent(emptyCopy[id]);
      expect(screen.queryByText("0")).not.toBeInTheDocument();
      unmount();
    }
  });

  test("an error card names the card, offers Retry, and shows no number", () => {
    const onRetry = vi.fn();
    renderCard(
      "lowStock",
      { id: "lowStock", error: "Mock failure for lowStock" },
      onRetry,
    );

    expect(
      screen.getByText("Could not load Low stock. Try again."),
    ).toBeInTheDocument();
    expect(screen.queryByText("6")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test("one failing card leaves the other cards showing their values", () => {
    render(
      <>
        <IndicatorCard
          id="lowStock"
          result={{ id: "lowStock", error: "Mock failure for lowStock" }}
          filters={filters}
          onRetry={vi.fn()}
        />
        <IndicatorCard
          id="availableStock"
          result={value("availableStock", 98)}
          filters={filters}
          onRetry={vi.fn()}
        />
      </>,
    );

    expect(
      screen.getByText("Could not load Low stock. Try again."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Available stock, 98 units" }),
    ).toHaveTextContent("98");
  });

  test("warning and critical states carry words, and ok adds no status", () => {
    const warning = renderCard("lowStock", value("lowStock", 6, "warning"));
    expect(
      screen.getByRole("link", {
        name: "Low stock, 6 items, Needs attention",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    warning.unmount();

    const critical = renderCard("lowStock", value("lowStock", 3, "critical"));
    expect(
      screen.getByRole("link", { name: "Low stock, 3 items, Urgent" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Urgent")).toBeInTheDocument();
    critical.unmount();

    renderCard("lowStock", value("lowStock", 6, "ok"));
    expect(
      screen.getByRole("link", { name: "Low stock, 6 items" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Needs attention")).not.toBeInTheDocument();
    expect(screen.queryByText("Urgent")).not.toBeInTheDocument();
  });
});
