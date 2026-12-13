// Append-only stock ledger entries from docs/specs/request-workflow.md §6.
// Reservations are not movements, but they are recorded so the audit trail
// explains every change to available and reserved quantities.

export type LedgerEntryKind =
  | "reserve"
  | "release"
  | "dispatch"
  | "receipt"
  | "adjustment"
  | "purchase";

export interface StockLedgerEntry {
  id: string;
  officeId: string;
  itemId: string;
  requestId: string;
  lineId: string;
  kind: LedgerEntryKind;
  quantity: number;
  actorId: string;
  at: string;
  reason: string | null;
  /** Available balance immediately before and after a manual adjustment. */
  before?: number;
  after?: number;
}
