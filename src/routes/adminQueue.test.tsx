import { beforeEach, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { createRequestStore } from "../data/requestStore";
import { ApprovalQueuePage } from "./ApprovalQueuePage";

const NOW = new Date("2026-12-10T06:00:00.000Z");

beforeEach(() => {
  window.localStorage.clear();
});

test("the admin queue lists submitted replenishment requests", () => {
  const store = createRequestStore({ now: () => NOW });
  const created = store.createDraft(
    {
      id: "zone-north-manager",
      name: "Zone Manager",
      role: "zone_inv_manager",
      officeId: "zone-north",
      approveBeyondAvailableStockAt: [],
    },
    {
      kind: "replenishment",
      lines: [{ itemId: "item-pens", requestedQuantity: 5 }],
      justification: "Zone shortfall",
      linkedRequestId: "req-partial",
    },
  );
  if (!created.ok) throw new Error("create failed");
  const submitted = store.submit(
    {
      id: "zone-north-manager",
      name: "Zone Manager",
      role: "zone_inv_manager",
      officeId: "zone-north",
      approveBeyondAvailableStockAt: [],
    },
    created.data.id,
  );
  if (!submitted.ok) throw new Error("submit failed");

  resetLocation("/approvals?role=admin");
  render(<ApprovalQueuePage />);

  expect(screen.getByText(submitted.data.reference)).toBeInTheDocument();
});
