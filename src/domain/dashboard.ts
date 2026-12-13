// Contracts for the Admin dashboard, from docs/specs/admin-dashboard.md §9.

import type { ItemCategory } from "./item";
// The mock repository returns these shapes; screens never import fixtures.

export type IndicatorId =
  | "totalItems"
  | "availableStock"
  | "lowStock"
  | "pendingRequests"
  | "approvedRequests"
  | "dispatchedRequests"
  | "outstandingDeliveries";

export interface IndicatorDelta {
  value: number;
  direction: "up" | "down";
  periodDays: number;
}

export interface IndicatorValue {
  id: IndicatorId;
  value: number;
  delta?: IndicatorDelta;
  status: "ok" | "warning" | "critical";
}

export interface IndicatorError {
  id: IndicatorId;
  error: string;
}

export type IndicatorResult = IndicatorValue | IndicatorError;

export type TransactionDirection = "in" | "out" | "adjustment";

export interface TransactionRow {
  id: string;
  occurredAt: string;
  itemId: string;
  itemName: string;
  zoneId: string | null;
  zoneName: string | null;
  quantity: number;
  direction: TransactionDirection;
}

export interface ItemRow {
  id: string;
  sku: string;
  name: string;
  category?: ItemCategory;
  available: number;
  reorderLevel: number;
  unit: string;
}

export type RequestStatus =
  "Submitted" | "Under Review" | "Approved" | "Partially Approved" | "Dispatched";

export const PIPELINE_STAGE_ORDER: readonly RequestStatus[] = [
  "Submitted",
  "Under Review",
  "Approved",
  "Partially Approved",
  "Dispatched",
];

export interface PipelineStage {
  status: RequestStatus;
  count: number;
}

export interface RequestRow {
  id: string;
  reference: string;
  zoneId: string;
  zoneName: string;
  status: RequestStatus;
  submittedAt: string;
  itemCount: number;
}

export type TransferStatus =
  "Approved" | "Partially Approved" | "Dispatched" | "Received";

export interface TransferRow {
  id: string;
  reference: string;
  zoneId: string;
  status: TransferStatus;
  dispatchedAt: string | null;
  expectedDeliveryAt: string | null;
  receivedAt: string | null;
}

export type ZoneFilter = string | "all" | "unassigned";

export interface DashboardQuery {
  zone: ZoneFilter;
  rangeDays: number;
  from: string;
  to: string;
}

export interface DashboardSnapshot {
  generatedAt: string;
  zoneFilter: ZoneFilter;
  dateRange: { from: string; to: string; days: number };
  indicators: IndicatorResult[];
  pipeline: PipelineStage[];
  recentTransactions: TransactionRow[];
  attention: { lowStock: ItemRow[]; pending: RequestRow[] };
}

export interface DashboardRepository {
  getSnapshot(query: DashboardQuery): Promise<DashboardSnapshot>;
}

export interface DashboardFixture {
  items: ItemRow[];
  requests: RequestRow[];
  transfers: TransferRow[];
  transactions: TransactionRow[];
}
