import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { ApprovalDetailPage } from "./ApprovalDetailPage";
import { ApprovalQueuePage } from "./ApprovalQueuePage";

const NOW = new Date("2026-12-10T06:00:00.000Z");

beforeEach(() => {
  window.localStorage.clear();
});

test("the queue lists only incoming requests for the actor's zone", () => {
  resetLocation("/approvals?role=zone&office=zone-south");
  render(<ApprovalQueuePage />);

  expect(screen.getByText("ST-REQ-2026-00002")).toBeInTheDocument();
  expect(screen.queryByText("ST-REQ-2026-00001")).toBeNull();
});

test("a partial decision with a reason derives Partially Approved", () => {
  resetLocation("/approvals/req-review?role=zone&office=zone-south");
  render(<ApprovalDetailPage requestId="req-review" now={() => NOW} />);

  fireEvent.change(screen.getByLabelText("Approve A4 Paper"), {
    target: { value: "5" },
  });
  fireEvent.change(screen.getByLabelText("Reason for A4 Paper"), {
    target: { value: "Budget allows five" },
  });
  fireEvent.click(screen.getByRole("button", { name: /record decision/i }));

  expect(screen.getByText(/Decision recorded: Partially Approved/)).toBeInTheDocument();
  expect(
    screen.getByText(/12 requested, 5 approved — 7 short: Budget allows five/),
  ).toBeInTheDocument();
});

test("a reduction without a reason is refused", () => {
  resetLocation("/approvals/req-review?role=zone&office=zone-south");
  render(<ApprovalDetailPage requestId="req-review" now={() => NOW} />);

  fireEvent.change(screen.getByLabelText("Approve A4 Paper"), {
    target: { value: "3" },
  });
  fireEvent.click(screen.getByRole("button", { name: /record decision/i }));

  expect(
    screen.getByText("A reason is required for every reduction."),
  ).toBeInTheDocument();
});

test("the fulfilling manager confirms a prepared dispatch", () => {
  resetLocation("/approvals/req-ready?role=zone&office=zone-north");
  window.localStorage.setItem("stationery.demoActor.v1", "zone_inv_manager-zone-north-1");
  render(<ApprovalDetailPage requestId="req-ready" now={() => NOW} />);

  fireEvent.click(screen.getByRole("button", { name: /confirm dispatch/i }));
  expect(screen.getByText(/Dispatch confirmed: Dispatched/)).toBeInTheDocument();
});

test("the fulfilling manager cancels a pre-dispatch request with a reason", () => {
  resetLocation("/approvals/req-approved?role=zone&office=zone-north");
  window.localStorage.setItem("stationery.demoActor.v1", "zone_inv_manager-zone-north-1");
  render(<ApprovalDetailPage requestId="req-approved" now={() => NOW} />);

  fireEvent.change(screen.getByLabelText(/cancellation reason/i), {
    target: { value: "Cannot serve this month" },
  });
  fireEvent.click(screen.getByRole("button", { name: /cancel request/i }));

  expect(screen.getByText(/Request cancelled: Cancelled/)).toBeInTheDocument();
});

test("a zone manager can raise the branch shortfall from a partial approval", () => {
  resetLocation("/approvals/req-partial?role=zone&office=zone-north");
  window.localStorage.setItem("stationery.demoActor.v1", "zone_inv_manager-zone-north-1");
  render(<ApprovalDetailPage requestId="req-partial" now={() => NOW} />);

  expect(
    screen.getByRole("link", { name: /request shortfall from admin/i }),
  ).toHaveAttribute(
    "href",
    "/requests/new?kind=replenishment&linkedTo=req-partial&role=zone&office=zone-north",
  );
});

test("the queue and detail hide a request from another zone", () => {
  resetLocation("/approvals/req-review?role=zone&office=zone-north");
  render(<ApprovalDetailPage requestId="req-review" now={() => NOW} />);
  expect(screen.getByText(/not visible to North Zone/)).toBeInTheDocument();
});

test("open receipt link preserves the receiving office role and officeId", () => {
  resetLocation("/approvals/req-dispatched?role=branch&office=branch-south-1");
  render(<ApprovalDetailPage requestId="req-dispatched" now={() => NOW} />);

  expect(screen.getByRole("link", { name: /open receipt/i })).toHaveAttribute(
    "href",
    "/receipts/req-dispatched?role=branch&office=branch-south-1",
  );
});
