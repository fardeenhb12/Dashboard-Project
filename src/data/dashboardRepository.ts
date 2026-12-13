import type {
  DashboardFixture,
  DashboardQuery,
  DashboardRepository,
  DashboardSnapshot,
  IndicatorId,
  IndicatorResult,
  IndicatorValue,
  ItemRow,
  PipelineStage,
  RequestRow,
  TransactionRow,
  TransferRow,
  ZoneFilter,
} from "../domain/dashboard";
import { PIPELINE_STAGE_ORDER } from "../domain/dashboard";
import { createDashboardFixture, type DashboardScenario } from "./dashboardFixture";
import { DAY_MS, MINUTE_MS } from "./time";

export interface MockDashboardOptions {
  now?: Date;
  scenario?: DashboardScenario;
  failIndicatorId?: IndicatorId;
  // Backdates generatedAt so the stale state can be exercised; the screen treats
  // data older than 15 minutes as stale.
  staleMinutes?: number;
}

const INDICATOR_ORDER: IndicatorId[] = [
  "totalItems",
  "availableStock",
  "lowStock",
  "pendingRequests",
  "approvedRequests",
  "dispatchedRequests",
  "outstandingDeliveries",
];

export function defaultDashboardQuery(now: Date = new Date()): DashboardQuery {
  return {
    zone: "all",
    rangeDays: 7,
    from: new Date(now.getTime() - 7 * DAY_MS).toISOString(),
    to: now.toISOString(),
  };
}

export function createMockDashboardRepository(
  options: MockDashboardOptions = {},
): DashboardRepository {
  // A fixed `now` keeps tests deterministic; without it every call reads the
  // clock, so `generatedAt` and the stale note follow a real Refresh.
  const clock = options.now ? () => options.now! : () => new Date();

  return {
    async getSnapshot(query) {
      const now = clock();
      const fixture = createDashboardFixture(now, options.scenario);
      return buildSnapshot(
        fixture,
        query,
        now,
        options.failIndicatorId,
        options.staleMinutes,
      );
    },
  };
}

function buildSnapshot(
  fixture: DashboardFixture,
  query: DashboardQuery,
  now: Date,
  failIndicatorId?: IndicatorId,
  staleMinutes = 0,
): DashboardSnapshot {
  const lowStockItems = fixture.items.filter(
    (item) => item.available <= item.reorderLevel,
  );
  const pendingRequests = fixture.requests.filter(
    (request) => request.status === "Submitted" || request.status === "Under Review",
  );
  const approvedRequests = fixture.requests.filter(
    (request) => request.status === "Approved" || request.status === "Partially Approved",
  );
  const dispatchedTransfers = fixture.transfers.filter(
    (transfer) => transfer.status === "Dispatched" && transfer.receivedAt === null,
  );
  const outstandingTransfers = dispatchedTransfers.filter(
    (transfer) =>
      transfer.expectedDeliveryAt !== null &&
      Date.parse(transfer.expectedDeliveryAt) < now.getTime(),
  );

  const zonePending = pendingRequests.filter((request) =>
    inZone(request.zoneId, query.zone),
  );
  const zoneApproved = approvedRequests.filter((request) =>
    inZone(request.zoneId, query.zone),
  );
  const zoneDispatched = dispatchedTransfers.filter((transfer) =>
    inZone(transfer.zoneId, query.zone),
  );
  const zoneOutstanding = outstandingTransfers.filter((transfer) =>
    inZone(transfer.zoneId, query.zone),
  );

  const values: Record<IndicatorId, IndicatorValue> = {
    totalItems: value("totalItems", fixture.items.length, "ok"),
    availableStock: value(
      "availableStock",
      fixture.items.reduce((sum, item) => sum + item.available, 0),
      "ok",
    ),
    lowStock: value(
      "lowStock",
      lowStockItems.length,
      lowStockItems.some((item) => item.available === 0)
        ? "critical"
        : lowStockItems.length > 0
          ? "warning"
          : "ok",
    ),
    pendingRequests: value(
      "pendingRequests",
      zonePending.length,
      zonePending.length > 0 ? "warning" : "ok",
    ),
    approvedRequests: value("approvedRequests", zoneApproved.length, "ok"),
    dispatchedRequests: value("dispatchedRequests", zoneDispatched.length, "ok"),
    outstandingDeliveries: value(
      "outstandingDeliveries",
      zoneOutstanding.length,
      zoneOutstanding.length > 0 ? "warning" : "ok",
    ),
  };

  const indicators = INDICATOR_ORDER.map<IndicatorResult>((id) =>
    failIndicatorId === id ? { id, error: `Mock failure for ${id}` } : values[id],
  );

  const pipeline: PipelineStage[] = PIPELINE_STAGE_ORDER.map((status) => ({
    status,
    count: fixture.requests.filter(
      (request) => request.status === status && inZone(request.zoneId, query.zone),
    ).length,
  }));

  return {
    generatedAt: new Date(now.getTime() - staleMinutes * MINUTE_MS).toISOString(),
    zoneFilter: query.zone,
    dateRange: { from: query.from, to: query.to, days: query.rangeDays },
    indicators,
    pipeline,
    recentTransactions: recentTransactions(fixture.transactions, query),
    attention: {
      lowStock: sortLowStock(lowStockItems).slice(0, 5),
      pending: sortPending(zonePending, now).slice(0, 5),
    },
  };
}

function value(
  id: IndicatorId,
  amount: number,
  status: IndicatorValue["status"],
): IndicatorValue {
  return { id, value: amount, status };
}

function inZone(zoneId: string | null, zone: ZoneFilter): boolean {
  if (zone === "all") return true;
  if (zone === "unassigned") return zoneId === null;
  return zoneId === zone;
}

function recentTransactions(
  transactions: TransactionRow[],
  query: DashboardQuery,
): TransactionRow[] {
  const from = Date.parse(query.from);
  const to = Date.parse(query.to);

  return transactions
    .filter((transaction) => {
      const at = Date.parse(transaction.occurredAt);
      return at >= from && at <= to && inZone(transaction.zoneId, query.zone);
    })
    .sort(
      (a, b) =>
        Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || a.id.localeCompare(b.id),
    )
    .slice(0, 10);
}

function lowStockRank(item: ItemRow): number {
  if (item.available === 0) return 3;
  if (item.available < item.reorderLevel) return 2;
  return 1;
}

function sortLowStock(items: ItemRow[]): ItemRow[] {
  return [...items].sort(
    (a, b) =>
      lowStockRank(b) - lowStockRank(a) ||
      b.reorderLevel - b.available - (a.reorderLevel - a.available) ||
      a.name.localeCompare(b.name),
  );
}

function pendingRank(request: RequestRow, now: Date): number {
  const age = Math.floor((now.getTime() - Date.parse(request.submittedAt)) / DAY_MS);
  if (age > 7) return 3;
  if (age >= 3) return 2;
  return 1;
}

function sortPending(requests: RequestRow[], now: Date): RequestRow[] {
  return [...requests].sort(
    (a, b) =>
      pendingRank(b, now) - pendingRank(a, now) ||
      Date.parse(a.submittedAt) - Date.parse(b.submittedAt) ||
      a.reference.localeCompare(b.reference),
  );
}

// Backs the dispatched and outstanding indicators; not returned in the snapshot.
export type { TransferRow };
