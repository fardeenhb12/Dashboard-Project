import type { OfficeFixture, OfficeItem, OfficeRequestStatus } from "../domain/officeDashboard";
import { OFFICES } from "./offices";
import { DAY_MS } from "./time";

const STATUSES: OfficeRequestStatus[] = [
  "Submitted",
  "Under Review",
  "Approved",
  "Partially Approved",
  "Dispatched",
  "Partially Received",
  "Received",
  "Completed",
  "Rejected",
  "Cancelled",
  "Awaiting Stock",
  "Ready for Dispatch",
  "Draft",
];

export function createOfficeFixture(now: Date): OfficeFixture {
  const at = (daysAgo: number) =>
    new Date(now.getTime() - daysAgo * DAY_MS).toISOString();
  const items = OFFICES.flatMap((office, index): OfficeItem[] => [
    {
      id: `${office.id}-paper`,
      officeId: office.id,
      sku: "PAPER-A4",
      name: "A4 paper",
      category: "Paper and notebooks",
      available: 20 + index * 10,
      reorderLevel: 10,
      unit: "reams",
    },
    {
      id: `${office.id}-pens`,
      officeId: office.id,
      sku: "PEN-BLUE",
      name: "Blue pens",
      category: "Pens and pencils",
      available: index,
      reorderLevel: 8,
      unit: "boxes",
    },
    {
      id: `${office.id}-toner`,
      officeId: office.id,
      sku: "TONER",
      name: "Printer toner",
      category: "Printing supplies",
      available: index % 2,
      reorderLevel: 2,
      unit: "cartridges",
    },
  ]);
  const requests = OFFICES.flatMap((office) =>
    STATUSES.map((status, index) => ({
      id: `${office.id}-request-${index}`,
      reference: `${office.role === "zone" ? "REP" : "REQ"}-${office.id.replace("branch-", "").replace("zone-", "").toUpperCase()}-${String(index + 1).padStart(3, "0")}`,
      fromOfficeId: office.id,
      toOfficeId: office.parentId,
      submittedAt: at(index === 0 ? 9 : index / 2),
      status,
      itemCount: (index % 4) + 1,
    })),
  );
  const deliveries = OFFICES.flatMap((office) => [
    {
      id: `${office.id}-late`,
      reference: `DEL-${office.id.toUpperCase()}-01`,
      fromOfficeId: office.parentId,
      toOfficeId: office.id,
      status: "Dispatched" as const,
      expectedDeliveryAt: at(2),
      receivedAt: null,
    },
    {
      id: `${office.id}-partial`,
      reference: `DEL-${office.id.toUpperCase()}-02`,
      fromOfficeId: office.parentId,
      toOfficeId: office.id,
      status: "Partially Received" as const,
      expectedDeliveryAt: at(-1),
      receivedAt: null,
    },
    {
      id: `${office.id}-undated`,
      reference: `DEL-${office.id.toUpperCase()}-03`,
      fromOfficeId: office.parentId,
      toOfficeId: office.id,
      status: "Dispatched" as const,
      expectedDeliveryAt: null,
      receivedAt: null,
    },
    {
      id: `${office.id}-received`,
      reference: `DEL-${office.id.toUpperCase()}-04`,
      fromOfficeId: office.parentId,
      toOfficeId: office.id,
      status: "Received" as const,
      expectedDeliveryAt: at(5),
      receivedAt: at(4),
    },
  ]);
  const transactions = OFFICES.flatMap((office) =>
    [1, 2, 3].map((day, index) => ({
      id: `${office.id}-movement-${day}`,
      officeId: office.id,
      occurredAt: at(day),
      itemId: `${office.id}-paper`,
      itemName: "A4 paper",
      zoneId: office.role === "zone" ? office.id : office.parentId,
      zoneName: null,
      quantity: day * 5,
      direction: index === 1 ? ("out" as const) : ("in" as const),
    })),
  );
  return { items, requests, deliveries, transactions };
}
