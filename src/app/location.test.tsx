import { beforeEach, describe, expect, test } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Link } from "./Link";
import { navigate, resetLocation, useLocation } from "./location";

function LocationProbe() {
  const { pathname, search } = useLocation();
  return <output>{`${pathname}|${search}`}</output>;
}

describe("location and Link", () => {
  beforeEach(() => {
    resetLocation("/");
  });

  test("reads pathname and search and updates on navigate", () => {
    render(<LocationProbe />);
    expect(screen.getByText("/|")).toBeInTheDocument();

    act(() => {
      navigate("/inventory?zone=zone-north");
    });

    expect(screen.getByText("/inventory|?zone=zone-north")).toBeInTheDocument();
  });

  test("Link navigates on unmodified left click and ignores modified clicks", () => {
    render(
      <>
        <LocationProbe />
        <Link to="/requests?status=pending">Pending</Link>
      </>,
    );

    const link = screen.getByRole("link", { name: "Pending" });
    fireEvent.click(link, { ctrlKey: true });
    expect(screen.getByText("/|")).toBeInTheDocument();

    fireEvent.click(link);
    expect(screen.getByText("/requests|?status=pending")).toBeInTheDocument();
  });
});
