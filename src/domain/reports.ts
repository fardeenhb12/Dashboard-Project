// Report queries from docs/specs/reporting.md. Pure functions over the store
// snapshot plus the item catalog; screens only format what these return.

import type { ItemCategory } from "./item";
import type { StockLedgerEntry } from "./ledger";
import type {
  OfficeStockBalance,
  RequestEvent,
  RequestKind,
  RequestStatus,
  StockRequest,
} from "./request";

export const ON_TIME_DAYS = 7;

export interface ReportFilters {
  from?: string | null;
  to?: string | null;
  officeId?: string | null;
  itemId?: string | null;
  category?: ItemCategory | null;
  status?: RequestStatus | null;
  kind?: RequestKind | null;
}

export interface ReportItem {
  id: string;
  name: string;
  category: ItemCategory;
  reorderLevel: number;
}

export interface InventoryReportRow {
  officeId: string;
  itemId: string;
  name: string;
  category: ItemCategory;
  available: number;
  reserved: number;
  dispatched: number;
  damaged: number;
  reorderLevel: number;
  low: boolean;
}

export interface ItemStockRow {
  itemId: string;
  name: string;
  category: ItemCategory;
  byOffice: Record<string, number>;
  totalAvailable: number;
}

export interface RequestReportRow {
  request: StockRequest;
  processingDays: number | null;
  fulfilmentDays: number | null;
  overdue: boolean;
}

export interface DistributionRow {
  fromOfficeId: string;
  toOfficeId: string;
  requests: number;
  sent: number;
  received: number;
}

export interface ConsumptionRow {
  month: string;
  officeId: string;
  itemId: string;
  quantity: number;
}

export interface ConsumptionForecastRow {
  officeId: string;
  itemId: string;
  months: Array<{ month: string; quantity: number }>;
  average: number;
  nextMonth: string;
  forecast: number;
}

export interface AdjustmentReportRow {
  entry: StockLedgerEntry;
}

export interface AuditRow {
  reference: string;
  event: RequestEvent;
}

export interface KpiSummary {
  averageProcessingDays: number | null;
  averageFulfilmentDays: number | null;
  fulfilledInFullPct: number | null;
  onTimePct: number | null;
  pendingCount: number;
  overdueCount: number;
  adjustmentRate: number | null;
}

const DAY_MS = 86_400_000;

function inRange(at: string | null, filters: ReportFilters): boolean {
  if (at === null) return false;
  if (filters.from && at.slice(0, 10) < filters.from) return false;
  if (filters.to && at.slice(0, 10) > filters.to) return false;
  return true;
}

function daysBetween(from: string | null, to: string | null): number | null {
  if (from === null || to === null) return null;
  return (new Date(to).getTime() - new Date(from).getTime()) / DAY_MS;
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function itemOf(items: ReportItem[], itemId: string): ReportItem | undefined {
  return items.find((item) => item.id === itemId);
}

export function inventoryReport(
  balances: OfficeStockBalance[],
  items: ReportItem[],
  filters: ReportFilters = {},
): InventoryReportRow[] {
  const rows: InventoryReportRow[] = [];
  for (const balance of balances) {
    const item = itemOf(items, balance.itemId);
    if (!item) continue;
    if (filters.officeId && balance.officeId !== filters.officeId) continue;
    if (filters.itemId && balance.itemId !== filters.itemId) continue;
    if (filters.category && item.category !== filters.category) continue;
    rows.push({
      officeId: balance.officeId,
      itemId: balance.itemId,
      name: item.name,
      category: item.category,
      available: balance.available,
      reserved: balance.reserved,
      dispatched: balance.dispatched,
      damaged: balance.damaged,
      reorderLevel: item.reorderLevel,
      low: balance.available <= item.reorderLevel,
    });
  }
  return rows.sort(
    (left, right) =>
      left.officeId.localeCompare(right.officeId) || left.name.localeCompare(right.name),
  );
}

export function itemStockReport(
  balances: OfficeStockBalance[],
  items: ReportItem[],
  filters: ReportFilters = {},
): ItemStockRow[] {
  const rows = new Map<string, ItemStockRow>();
  for (const balance of balances) {
    const item = itemOf(items, balance.itemId);
    if (!item) continue;
    if (filters.itemId && item.id !== filters.itemId) continue;
    if (filters.category && item.category !== filters.category) continue;
    if (filters.officeId && balance.officeId !== filters.officeId) continue;
    const row =
      rows.get(item.id) ??
      ({
        itemId: item.id,
        name: item.name,
        category: item.category,
        byOffice: {},
        totalAvailable: 0,
      } satisfies ItemStockRow);
    row.byOffice[balance.officeId] = balance.available;
    row.totalAvailable += balance.available;
    rows.set(item.id, row);
  }
  return [...rows.values()].sort((left, right) => left.name.localeCompare(right.name));
}

export function lowStockReport(
  balances: OfficeStockBalance[],
  items: ReportItem[],
  filters: ReportFilters = {},
): InventoryReportRow[] {
  return inventoryReport(balances, items, filters)
    .filter((row) => row.low)
    .sort(
      (left, right) =>
        Number(right.available === 0) - Number(left.available === 0) ||
        left.available - left.reorderLevel - (right.available - right.reorderLevel),
    );
}

function matchesRequest(request: StockRequest, filters: ReportFilters): boolean {
  if (filters.officeId) {
    if (
      request.fromOfficeId !== filters.officeId &&
      request.toOfficeId !== filters.officeId
    ) {
      return false;
    }
  }
  if (filters.status && request.status !== filters.status) return false;
  if (filters.kind && request.kind !== filters.kind) return false;
  if (filters.itemId && !request.lines.some((line) => line.itemId === filters.itemId)) {
    return false;
  }
  return true;
}

export function requestReport(
  requests: StockRequest[],
  now: Date,
  filters: ReportFilters = {},
): RequestReportRow[] {
  return requests
    .filter((request) => matchesRequest(request, filters))
    .filter((request) =>
      inRange(request.submittedAt ?? request.createdAt, filters),
    )
    .map((request) => {
      const processingDays = daysBetween(request.submittedAt, request.decidedAt);
      const fulfilmentDays = daysBetween(request.submittedAt, request.dispatchedAt);
      const age = daysBetween(request.submittedAt, now.toISOString());
      const final =
        request.dispatchedAt !== null ||
        request.cancelledAt !== null ||
        request.status === "Rejected";
      return {
        request,
        processingDays,
        fulfilmentDays,
        overdue: !final && age !== null && age > ON_TIME_DAYS,
      };
    })
    .sort((left, right) =>
      (left.request.submittedAt ?? "").localeCompare(right.request.submittedAt ?? ""),
    );
}

export function distributionReport(
  requests: StockRequest[],
  filters: ReportFilters = {},
): DistributionRow[] {
  const rows = new Map<string, DistributionRow>();
  for (const request of requests) {
    if (request.dispatchedAt === null || !inRange(request.dispatchedAt, filters)) continue;
    if (!matchesRequest(request, filters)) continue;
    const key = `${request.fromOfficeId}->${request.toOfficeId}`;
    const row =
      rows.get(key) ??
      ({
        fromOfficeId: request.fromOfficeId,
        toOfficeId: request.toOfficeId,
        requests: 0,
        sent: 0,
        received: 0,
      } satisfies DistributionRow);
    row.requests += 1;
    for (const line of request.lines) {
      row.sent += line.dispatchedQuantity;
      row.received += line.receivedQuantity;
    }
    rows.set(key, row);
  }
  return [...rows.values()].sort(
    (left, right) => right.sent - left.sent,
  );
}

export function consumptionReport(
  requests: StockRequest[],
  filters: ReportFilters = {},
): ConsumptionRow[] {
  const rows = new Map<string, ConsumptionRow>();
  for (const request of requests) {
    const at = request.dispatchedAt;
    if (at === null || !inRange(at, filters)) continue;
    if (filters.officeId && request.fromOfficeId !== filters.officeId) continue;
    for (const line of request.lines) {
      if (line.receivedQuantity === 0) continue;
      if (filters.itemId && line.itemId !== filters.itemId) continue;
      const month = at.slice(0, 7);
      const key = `${month}|${request.fromOfficeId}|${line.itemId}`;
      const row =
        rows.get(key) ??
        ({
          month,
          officeId: request.fromOfficeId,
          itemId: line.itemId,
          quantity: 0,
        } satisfies ConsumptionRow);
      row.quantity += line.receivedQuantity;
      rows.set(key, row);
    }
  }
  return [...rows.values()].sort(
    (left, right) =>
      right.month.localeCompare(left.month) ||
      left.officeId.localeCompare(right.officeId) ||
      left.itemId.localeCompare(right.itemId),
  );
}

/** Next calendar month for a `YYYY-MM` string. */
function nextMonthOf(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 7);
}

/**
 * Simple moving average over the last `window` months of received quantities,
 * per office and item. The forecast is the average rounded to whole units; no
 * model, no seasonality (BRD Phase 4).
 */
export function consumptionForecast(
  requests: StockRequest[],
  filters: ReportFilters = {},
  window = 3,
): ConsumptionForecastRow[] {
  const grouped = new Map<
    string,
    { officeId: string; itemId: string; months: Map<string, number> }
  >();
  for (const row of consumptionReport(requests, filters)) {
    const key = `${row.officeId}|${row.itemId}`;
    const group =
      grouped.get(key) ??
      { officeId: row.officeId, itemId: row.itemId, months: new Map<string, number>() };
    group.months.set(row.month, (group.months.get(row.month) ?? 0) + row.quantity);
    grouped.set(key, group);
  }

  return [...grouped.values()]
    .map((group) => {
      const months = [...group.months.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .slice(-window)
        .map(([month, quantity]) => ({ month, quantity }));
      const total = months.reduce((sum, month) => sum + month.quantity, 0);
      const average = Math.round((total / months.length) * 10) / 10;
      return {
        officeId: group.officeId,
        itemId: group.itemId,
        months,
        average,
        nextMonth: nextMonthOf(months[months.length - 1].month),
        forecast: Math.round(average),
      };
    })
    .sort(
      (left, right) =>
        left.officeId.localeCompare(right.officeId) ||
        left.itemId.localeCompare(right.itemId),
    );
}

export function adjustmentReport(
  ledger: StockLedgerEntry[],
  filters: ReportFilters = {},
): AdjustmentReportRow[] {
  return ledger
    .filter((entry) => entry.kind === "adjustment" || entry.kind === "release")
    .filter((entry) => inRange(entry.at, filters))
    .filter((entry) => !filters.officeId || entry.officeId === filters.officeId)
    .filter((entry) => !filters.itemId || entry.itemId === filters.itemId)
    .map((entry) => ({ entry }))
    .sort((left, right) => right.entry.at.localeCompare(left.entry.at));
}

export function auditReport(
  requests: StockRequest[],
  filters: ReportFilters = {},
  actorId?: string,
): AuditRow[] {
  const rows: AuditRow[] = [];
  for (const request of requests) {
    if (!matchesRequest(request, filters)) continue;
    for (const event of request.events) {
      if (!inRange(event.at, filters)) continue;
      if (filters.officeId && event.officeId !== filters.officeId) continue;
      if (actorId && event.actorId !== actorId) continue;
      rows.push({ reference: request.reference || "Draft", event });
    }
  }
  return rows.sort((left, right) => right.event.at.localeCompare(left.event.at));
}

export function kpis(
  requests: StockRequest[],
  ledger: StockLedgerEntry[],
  now: Date,
  targetDays = ON_TIME_DAYS,
): KpiSummary {
  const decided = requests.filter(
    (request) => request.decidedAt !== null && request.submittedAt !== null,
  );
  const dispatched = requests.filter(
    (request) => request.dispatchedAt !== null && request.submittedAt !== null,
  );
  const completed = requests.filter((request) => request.status === "Completed");

  const average = (values: number[]): number | null =>
    values.length === 0 ? null : round(values.reduce((a, b) => a + b, 0) / values.length);

  const processing = decided
    .map((request) => daysBetween(request.submittedAt, request.decidedAt))
    .filter((value): value is number => value !== null);
  const fulfilment = dispatched
    .map((request) => daysBetween(request.submittedAt, request.dispatchedAt))
    .filter((value): value is number => value !== null);
  const onTime = fulfilment.filter((days) => days <= targetDays);

  const fulfilledInFull = completed.filter((request) => {
    const requested = request.lines.reduce(
      (sum, line) => sum + line.requestedQuantity,
      0,
    );
    const received = request.lines.reduce((sum, line) => sum + line.receivedQuantity, 0);
    return requested > 0 && received === requested;
  });

  const pending = requests.filter(
    (request) => request.status === "Submitted" || request.status === "Under Review",
  );
  const overdue = requests.filter((request) => {
    if (request.dispatchedAt !== null || request.cancelledAt !== null) return false;
    if (request.status === "Rejected" || request.status === "Completed") return false;
    const age = daysBetween(request.submittedAt, now.toISOString());
    return age !== null && age > targetDays;
  });

  const adjustments = ledger.filter(
    (entry) => entry.kind === "adjustment" || entry.kind === "release",
  ).length;

  return {
    averageProcessingDays: average(processing),
    averageFulfilmentDays: average(fulfilment),
    fulfilledInFullPct:
      completed.length === 0
        ? null
        : Math.round((fulfilledInFull.length / completed.length) * 100),
    onTimePct:
      fulfilment.length === 0
        ? null
        : Math.round((onTime.length / fulfilment.length) * 100),
    pendingCount: pending.length,
    overdueCount: overdue.length,
    adjustmentRate:
      ledger.length === 0 ? null : Math.round((adjustments / ledger.length) * 100),
  };
}
