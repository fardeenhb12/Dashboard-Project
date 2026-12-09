import type { IndicatorId, IndicatorResult, ItemRow, TransactionRow } from "./dashboard";

export type OfficeRole = "zone" | "branch";

export interface OfficeContext {
  role: OfficeRole;
  officeId: string;
  branchStockTracking: boolean;
}

export interface Office {
  id: string;
  name: string;
  role: OfficeRole;
  parentId: string;
}

export interface OfficeQuery extends OfficeContext {
  from: string;
  to: string;
  rangeDays: number;
}

export type OfficeRequestStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "Approved"
  | "Partially Approved"
  | "Rejected"
  | "Awaiting Stock"
  | "Ready for Dispatch"
  | "Dispatched"
  | "Partially Received"
  | "Received"
  | "Completed"
  | "Cancelled";

export interface OfficeRequest {
  id: string;
  reference: string;
  fromOfficeId: string;
  toOfficeId: string;
  submittedAt: string;
  status: OfficeRequestStatus;
  itemCount: number;
}

export interface OfficeDelivery {
  id: string;
  reference: string;
  fromOfficeId: string;
  toOfficeId: string;
  status: "Dispatched" | "Partially Received" | "Received";
  expectedDeliveryAt: string | null;
  receivedAt: string | null;
}

export interface OfficeItem extends ItemRow {
  officeId: string;
}

export interface OfficeTransaction extends TransactionRow {
  officeId: string;
}

export interface OfficeFixture {
  items: OfficeItem[];
  requests: OfficeRequest[];
  deliveries: OfficeDelivery[];
  transactions: OfficeTransaction[];
}

export interface OfficeSnapshot {
  context: OfficeContext;
  generatedAt: string;
  indicators: IndicatorResult[];
  recentRequests: OfficeRequest[];
  replenishmentRequests: OfficeRequest[];
  incomingDeliveries: OfficeDelivery[];
  recentTransactions: OfficeTransaction[];
  attention: {
    lowStock: OfficeItem[];
    pending: OfficeRequest[];
    overdue: OfficeDelivery[];
  };
}

export interface OfficeDashboardRepository {
  getSnapshot(query: OfficeQuery): Promise<OfficeSnapshot>;
}

export const STOCK_INDICATORS: IndicatorId[] = [
  "totalItems",
  "availableStock",
  "lowStock",
];
export const REQUEST_INDICATORS: IndicatorId[] = [
  "pendingRequests",
  "approvedRequests",
  "dispatchedRequests",
  "outstandingDeliveries",
];
