// Record-only procurement (Q-04): stock bought into the central office.
// No suppliers, purchase orders, or buying integration in the demo.

export interface PurchaseInput {
  itemId: string;
  quantity: number;
  /** ISO date (YYYY-MM-DD) the stock was purchased or received. */
  purchasedOn: string;
  reference: string;
}

export interface PurchaseRecord extends PurchaseInput {
  id: string;
  officeId: string;
  actorId: string;
  at: string;
  before: number;
  after: number;
}
