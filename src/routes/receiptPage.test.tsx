import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { createRequestStore } from "../data/requestStore";
import { createSettingsStore } from "../data/settingsStore";
import { ReceiptPage } from "./ReceiptPage";

const NOW = new Date("2026-12-10T06:00:00.000Z");

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem("stationery.demoActor.v1", "br_receiver-branch-south-1-1");
  resetLocation("/receipts/req-dispatched?role=branch&office=branch-south-1");
});

test("records a partial receipt and disposes of the shortage", () => {
  render(<ReceiptPage requestId="req-dispatched" now={() => NOW} />);

  fireEvent.change(screen.getByLabelText("Received Tape"), {
    target: { value: "3" },
  });
  fireEvent.click(screen.getByRole("button", { name: /confirm receipt/i }));
  expect(screen.getByText(/Receipt recorded: Partially Received/)).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Disposition reason for Tape"), {
    target: { value: "Short shipment accepted" },
  });
  fireEvent.click(screen.getByRole("button", { name: /accept shortage/i }));
  expect(screen.getByText(/Discrepancy resolved: Completed/)).toBeInTheDocument();
});

test("refuses receipt above the dispatched quantity", () => {
  render(<ReceiptPage requestId="req-dispatched" now={() => NOW} />);

  fireEvent.change(screen.getByLabelText("Received Tape"), {
    target: { value: "9" },
  });
  fireEvent.click(screen.getByRole("button", { name: /confirm receipt/i }));
  expect(
    screen.getByText(/Received cannot be below the earlier total or above/),
  ).toBeInTheDocument();
});

test("shows a notice for an actor without receiving authority", () => {
  window.localStorage.setItem("stationery.demoActor.v1", "br_requester-branch-south-1-1");
  render(<ReceiptPage requestId="req-dispatched" now={() => NOW} />);
  expect(screen.getByText(/Only the receiving Branch Receiver/)).toBeInTheDocument();
});

test("records a branch balance and ledger row when Q-01 branchStockTracking is on", () => {
  render(<ReceiptPage requestId="req-dispatched" now={() => NOW} />);

  fireEvent.change(screen.getByLabelText("Received Tape"), {
    target: { value: "6" },
  });
  fireEvent.click(screen.getByRole("button", { name: /confirm receipt/i }));
  expect(screen.getByText(/Receipt recorded: Completed/)).toBeInTheDocument();

  const snapshot = createRequestStore({ now: () => NOW }).getSnapshot();
  expect(
    snapshot.balances.some((b) => b.officeId === "branch-south-1" && b.available === 6),
  ).toBe(true);
  expect(
    snapshot.ledger.some(
      (entry) =>
        entry.officeId === "branch-south-1" &&
        entry.requestId === "req-dispatched" &&
        entry.quantity === 6,
    ),
  ).toBe(true);
});

test("records receipt only without branch balance or ledger when Q-01 branchStockTracking is off", () => {
  createSettingsStore().set("branchStockTracking", false);
  render(<ReceiptPage requestId="req-dispatched" now={() => NOW} />);

  fireEvent.change(screen.getByLabelText("Received Tape"), {
    target: { value: "6" },
  });
  fireEvent.click(screen.getByRole("button", { name: /confirm receipt/i }));
  expect(screen.getByText(/Receipt recorded: Completed/)).toBeInTheDocument();

  const snapshot = createRequestStore({ now: () => NOW }).getSnapshot();
  expect(snapshot.balances.some((b) => b.officeId === "branch-south-1")).toBe(false);
  expect(snapshot.ledger.some((entry) => entry.officeId === "branch-south-1")).toBe(
    false,
  );
});
