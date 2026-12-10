import { beforeEach, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { ApprovalDetailPage } from "./ApprovalDetailPage";

const NOW = new Date("2026-12-10T06:00:00.000Z");

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem(
    "stationery.demoActor.v1",
    "zone_inv_manager-zone-north-1",
  );
  resetLocation("/approvals/req-partial?role=zone&office=zone-north");
});

test("the timeline lists every event with its reason", () => {
  render(<ApprovalDetailPage requestId="req-partial" now={() => NOW} />);

  const timeline = screen.getByRole("list", { name: /request timeline/i });
  expect(timeline).toBeInTheDocument();
  expect(screen.getByText("Submitted")).toBeInTheDocument();
  expect(screen.getByText("Decided")).toBeInTheDocument();
  expect(
    screen.getAllByText(/Zone stock capped; remainder requested from Admin/).length,
  ).toBeGreaterThan(0);
});

test("a sibling branch cannot see the timeline", () => {
  resetLocation("/approvals/req-partial?role=branch&office=branch-north-2");
  render(<ApprovalDetailPage requestId="req-partial" now={() => NOW} />);
  expect(
    screen.getByText(/This request is not visible to North Branch 2/),
  ).toBeInTheDocument();
  expect(screen.queryByRole("list", { name: /request timeline/i })).toBeNull();
});
