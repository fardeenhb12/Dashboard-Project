// Periodic stock counts (Q-07). Completing a count posts a reasoned
// adjustment for every variance, so a count never rewrites ledger history.

export interface CountLineInput {
  itemId: string;
  counted: number;
}

export interface StockCountLine {
  itemId: string;
  expected: number;
  counted: number;
  variance: number;
}

export interface StockCountSession {
  id: string;
  officeId: string;
  actorId: string;
  at: string;
  lines: StockCountLine[];
}

export interface StockCountInput {
  officeId: string;
  lines: CountLineInput[];
}
