import type { IndicatorId, IndicatorResult, IndicatorValue } from "../domain/dashboard";
import {
  REQUEST_INDICATORS,
  STOCK_INDICATORS,
  type OfficeDashboardRepository,
  type OfficeFixture,
  type OfficeRequest,
} from "../domain/officeDashboard";
import { createOfficeFixture } from "./officeFixture";
import { OFFICES, resolveOfficeContext } from "./offices";
import { MINUTE_MS } from "./time";

export interface MockOfficeOptions {
  now?: Date;
  fixture?: OfficeFixture;
  failIndicatorId?: IndicatorId;
  staleMinutes?: number;
}

const pending = (r: OfficeRequest) =>
  r.status === "Submitted" || r.status === "Under Review";
const approved = (r: OfficeRequest) =>
  r.status === "Approved" || r.status === "Partially Approved";
const dispatched = (r: OfficeRequest) =>
  r.status === "Dispatched" || r.status === "Partially Received";
const oldest = (a: OfficeRequest, b: OfficeRequest) =>
  Date.parse(a.submittedAt) - Date.parse(b.submittedAt) ||
  a.reference.localeCompare(b.reference);

export function createMockOfficeRepository(
  options: MockOfficeOptions = {},
): OfficeDashboardRepository {
  return {
    async getSnapshot(query) {
      const context = resolveOfficeContext(
        query.role,
        query.officeId,
        query.branchStockTracking,
      );
      const now = options.now ?? new Date();
      const data = options.fixture ?? createOfficeFixture(now);
      const office = OFFICES.find((candidate) => candidate.id === context.officeId)!;
      const tracksStock = context.role === "zone" || context.branchStockTracking;
      const items = tracksStock ? data.items.filter((r) => r.officeId === office.id) : [];
      const lowStock = items
        .filter((r) => r.available <= r.reorderLevel)
        .sort(
          (a, b) =>
            Number(b.available === 0) - Number(a.available === 0) ||
            Number(b.available < b.reorderLevel) - Number(a.available < a.reorderLevel) ||
            b.reorderLevel - b.available - (a.reorderLevel - a.available) ||
            a.name.localeCompare(b.name),
        );
      const incoming = data.requests.filter(
        (r) =>
          r.toOfficeId === office.id &&
          OFFICES.some(
            (child) =>
              child.role === "branch" &&
              child.parentId === office.id &&
              child.id === r.fromOfficeId,
          ),
      );
      const outgoing = data.requests.filter(
        (r) => r.fromOfficeId === office.id && r.toOfficeId === office.parentId,
      );
      const requests = context.role === "zone" ? incoming : outgoing;
      const waiting = requests.filter(pending);
      const deliveries = data.deliveries
        .filter(
          (r) =>
            r.toOfficeId === office.id &&
            r.fromOfficeId === office.parentId &&
            (r.status === "Dispatched" || r.status === "Partially Received") &&
            r.receivedAt === null,
        )
        .sort(
          (a, b) =>
            (a.expectedDeliveryAt === null
              ? Infinity
              : Date.parse(a.expectedDeliveryAt)) -
              (b.expectedDeliveryAt === null
                ? Infinity
                : Date.parse(b.expectedDeliveryAt)) ||
            a.reference.localeCompare(b.reference),
        );
      const overdue = deliveries.filter(
        (r) =>
          r.expectedDeliveryAt !== null &&
          Date.parse(r.expectedDeliveryAt) < now.getTime(),
      );
      const from = Date.parse(query.from);
      const to = Date.parse(query.to);
      const inRange = (at: string) => Date.parse(at) >= from && Date.parse(at) <= to;
      const recent = (rows: OfficeRequest[]) =>
        rows
          .filter((r) => inRange(r.submittedAt))
          .sort(
            (a, b) =>
              Date.parse(b.submittedAt) - Date.parse(a.submittedAt) ||
              a.reference.localeCompare(b.reference),
          )
          .slice(0, 10);
      const values: Record<IndicatorId, number> = {
        totalItems: items.length,
        availableStock: items.reduce((sum, r) => sum + r.available, 0),
        lowStock: lowStock.length,
        pendingRequests: waiting.length,
        approvedRequests: requests.filter(approved).length,
        dispatchedRequests: requests.filter(dispatched).length,
        outstandingDeliveries: overdue.length,
      };
      const ids = [...(tracksStock ? STOCK_INDICATORS : []), ...REQUEST_INDICATORS];
      const indicators = ids.map<IndicatorResult>((id) => {
        if (id === options.failIndicatorId) return { id, error: `Could not load ${id}` };
        let status: IndicatorValue["status"] = "ok";
        if (id === "lowStock" && lowStock.some((r) => r.available === 0))
          status = "critical";
        else if (
          (id === "lowStock" ||
            id === "pendingRequests" ||
            id === "outstandingDeliveries") &&
          values[id] > 0
        )
          status = "warning";
        return { id, value: values[id], status };
      });
      return {
        context,
        generatedAt: new Date(
          now.getTime() - (options.staleMinutes ?? 0) * MINUTE_MS,
        ).toISOString(),
        indicators,
        recentRequests: recent(requests),
        replenishmentRequests: context.role === "zone" ? recent(outgoing) : [],
        incomingDeliveries: deliveries.slice(0, 10),
        recentTransactions: tracksStock
          ? data.transactions
              .filter((r) => r.officeId === office.id && inRange(r.occurredAt))
              .sort(
                (a, b) =>
                  Date.parse(b.occurredAt) - Date.parse(a.occurredAt) ||
                  a.id.localeCompare(b.id),
              )
              .slice(0, 10)
          : [],
        attention: {
          lowStock: lowStock.slice(0, 5),
          pending: context.role === "zone" ? [...waiting].sort(oldest).slice(0, 5) : [],
          overdue: overdue.slice(0, 5),
        },
      };
    },
  };
}
