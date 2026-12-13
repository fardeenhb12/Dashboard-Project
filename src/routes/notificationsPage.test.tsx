import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { NotificationsPage } from "./NotificationsPage";

beforeEach(() => {
  window.localStorage.clear();
});

test("the zone sees submission notices", () => {
  resetLocation("/notifications?role=zone&office=zone-north");
  render(<NotificationsPage />);

  expect(screen.getByRole("list", { name: /notices/i })).toBeInTheDocument();
  expect(screen.getAllByText("Request submitted").length).toBeGreaterThan(0);
  expect(screen.getByText(/Email notifications are off/)).toBeInTheDocument();
});

test("the mock outbox lists an email per notice when the toggle is on", () => {
  window.localStorage.setItem(
    "stationery.settings.v1",
    JSON.stringify({ settings: { emailNotifications: true } }),
  );
  resetLocation("/notifications?role=zone&office=zone-north");
  render(<NotificationsPage />);

  expect(
    screen.getByText(/Mock transport only: one email per notice/),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Send .* mock email/ }));

  const outbox = screen.getByRole("list", { name: "Mock email outbox" });
  expect(within(outbox).getAllByText(/Request submitted/).length).toBeGreaterThan(0);
  expect(within(outbox).getAllByText(/@demo\.test/).length).toBeGreaterThan(0);
});

test("an office with nothing addressed to it sees the empty state", () => {
  window.localStorage.setItem(
    "stationery.requestStore.v1",
    JSON.stringify({
      requests: [],
      balances: [],
      nextReferenceSeq: 1,
      ledger: [],
      operations: [],
    }),
  );
  resetLocation("/notifications?role=branch&office=branch-south-2");
  window.localStorage.setItem(
    "stationery.demoActor.v1",
    "br_requester-branch-south-2-1",
  );
  render(<NotificationsPage />);

  expect(screen.getByText("No notices for this office.")).toBeInTheDocument();
});
