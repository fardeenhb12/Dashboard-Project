import { beforeEach, expect, test } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { resetLocation } from "../app/location";
import { createRequestStore } from "../data/requestStore";
import type { InventoryRepository } from "../domain/inventory";
import { NewRequestPage } from "./NewRequestPage";

const repository: InventoryRepository = {
  async getInventory() {
    return {
      scopeLabel: "Central catalog",
      roleLabel: "Admin",
      generatedAt: "2026-12-10T06:00:00.000Z",
      rows: [
        {
          id: "item-paper",
          sku: "ST-A4",
          name: "A4 Paper",
          available: 100,
          reorderLevel: 10,
          unit: "ream",
          officeId: "admin",
          officeName: "Admin Office",
        },
      ],
      totalCount: 1,
      lowStockCount: 0,
      stockHidden: false,
    };
  },
};

beforeEach(() => {
  window.localStorage.clear();
  resetLocation("/requests/new?role=branch&office=branch-north-1");
});

async function fill(quantity: string, justification?: string) {
  render(<NewRequestPage repository={repository} />);
  fireEvent.change(await screen.findByLabelText(/quantity for a4 paper/i), {
    target: { value: quantity },
  });
  if (justification !== undefined) {
    fireEvent.change(screen.getByLabelText(/justification/i), {
      target: { value: justification },
    });
  }
}

test("renders the catalog for a branch requester", async () => {
  render(<NewRequestPage repository={repository} />);
  expect(await screen.findByText("A4 Paper")).toBeInTheDocument();
  expect(screen.getByText("ST-A4")).toBeInTheDocument();
});

test("saves a draft, then submits it with a reference", async () => {
  await fill("3", "Monthly top-up");

  fireEvent.click(screen.getByRole("button", { name: /save draft/i }));
  expect(await screen.findByText(/draft saved/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /submit request/i }));
  expect(await screen.findByText(/ST-REQ-2026-\d{5}/)).toBeInTheDocument();
});

test("refuses submission without a justification", async () => {
  await fill("2");

  fireEvent.click(screen.getByRole("button", { name: /submit request/i }));
  expect(await screen.findByText("Justification is required.")).toBeInTheDocument();
});

test("refuses a quantity below one", async () => {
  await fill("0", "Top-up");

  fireEvent.click(screen.getByRole("button", { name: /save draft/i }));
  expect(await screen.findByText(/whole number of 1 or more/i)).toBeInTheDocument();
});

test("prefills a replenishment from the branch shortfall", async () => {
  resetLocation(
    "/requests/new?kind=replenishment&linkedTo=req-partial&role=zone&office=zone-north",
  );
  window.localStorage.setItem("stationery.demoActor.v1", "zone_inv_manager-zone-north-1");

  render(<NewRequestPage repository={repository} />);
  expect(
    await screen.findByRole("heading", { name: /new replenishment request/i }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/justification/i)).toHaveValue(
    "Shortfall from ST-REQ-2026-00004",
  );
});

test("asks an actor without the requester role to switch", async () => {
  resetLocation("/requests/new?role=branch&office=branch-south-1");
  window.localStorage.setItem("stationery.demoActor.v1", "br_receiver-branch-south-1-1");

  render(<NewRequestPage repository={repository} />);
  expect(
    await screen.findByText(/only a branch requester can raise this request/i),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /submit request/i })).toBeNull();
});

test("saves edited draft fields when submitting an existing draft", async () => {
  await fill("2", "Initial reason");

  fireEvent.click(screen.getByRole("button", { name: /save draft/i }));
  expect(await screen.findByText(/draft saved/i)).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText(/quantity for a4 paper/i), {
    target: { value: "5" },
  });
  fireEvent.change(screen.getByLabelText(/justification/i), {
    target: { value: "Updated reason" },
  });

  fireEvent.click(screen.getByRole("button", { name: /submit request/i }));
  expect(await screen.findByText(/ST-REQ-2026-\d{5}/)).toBeInTheDocument();

  const submitted = createRequestStore()
    .getSnapshot()
    .requests.find((request) => request.justification === "Updated reason");
  expect(submitted).toBeDefined();
  expect(submitted?.lines[0]?.requestedQuantity).toBe(5);
  expect(screen.getByLabelText(/justification/i)).toHaveValue("");
});
