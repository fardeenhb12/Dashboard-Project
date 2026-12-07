# Spec: Admin Dashboard

**Status:** Ready for implementation
**Milestone:** M1 Core inventory
**BRD:** §6.1 (FR-01 to FR-05), §7.3, §12, §13
**Open questions:** `docs/product/open-questions.md`
**Owner:** Fardeen

## 1. Purpose

Give the Admin Office one screen that answers three questions in under ten
seconds: what do we hold, what needs action, and what moved recently. The
dashboard is a decision surface, not a report — detail lives behind drills.

This is the first of three role dashboards. Zone and Branch dashboards have
their own spec (issue #13) so the Admin slice can ship alone.

## 2. Users

| Role | What they need from this screen |
|---|---|
| Admin Inventory Manager | Central stock health, zone demand, replenishment actions |
| Admin Approver | Pending zone requests and their age |
| Auditor / Management | Read-only totals and recent movements |
| System Administrator | Same as auditor, for configuration sanity |

One layout serves all four; actions are hidden when the role lacks permission.
Zone and Branch users do not use this route.

## 3. Scope

In scope: the Admin dashboard route, its seven indicator cards, the recent
transactions panel, zone and date filters, the attention rail, and minimal list
routes for every card target.

The minimal routes (`/inventory`, `/requests`, `/transfers`, `/ledger`) render a
shared filtered empty state until the full list screens ship. A card or rail
link must never point at a route that does not exist.

Out of scope: full list-screen behavior, the Zone and Branch dashboards (#13),
charts beyond sparklines, exports, notifications, forecasting, branch-level
inventory.

## 4. Indicators and panels (FR-05)

Every card shows a value and a label. Definitions are binding. The last row is
the transactions panel, not a card, but it is the eighth FR-05 element.

| Element | Value | Source | Zone filter | Date filter | Empty state |
|---|---|---|---|---|---|
| Total items | Active catalog items | Item catalog | ignored | ignored | "No items in catalog" + link |
| Available stock | Sum of available units, central only | Stock balance | ignored | ignored | "No stock recorded" |
| Low stock | Items at or below reorder level, central only | Stock balance + item levels | ignored | ignored | "All items above reorder level" |
| Pending requests | Zone requests in Submitted or Under Review | Requests | applies | ignored | "No requests waiting" |
| Approved requests | Approved or Partially Approved, not dispatched | Requests | applies | ignored | "Nothing approved awaiting dispatch" |
| Dispatched requests | Dispatched, not yet received | Transfers | applies | ignored | "No stock in transit" |
| Outstanding deliveries | Transfers past expected date without receipt | Transfers | applies | ignored | "All deliveries received" |
| Recent transactions (panel) | Last 10 ledger entries in the date window | Stock ledger | applies | applies | "No movements yet" |

Stock cards are central-only: changing the zone filter must not change them.
Date range scopes the transactions panel only. No card shows a delta in M1,
because there is no history store to compare against.

`branchStockTracking` (Q-01) is off in this spec: branch balances never appear.

### 4.1 Attention ordering

The rail lists at most five items per group, both taken from the same data as
their indicator.

**Low stock**, sorted by:
1. Bucket: `critical` when `available = 0`; `warning` when
   `0 < available < reorderLevel`; `notice` when `available = reorderLevel`.
2. Largest shortfall, `reorderLevel - available`.
3. Item name, A–Z.

**Pending requests**, sorted by:
1. Bucket: `critical` when age > 7 days; `warning` when 3–7 days; `notice` when
   < 3 days. Age is whole days from `submittedAt` to `generatedAt`, UTC.
2. Oldest `submittedAt` first.
3. Reference, A–Z.

Only requests in Submitted or Under Review enter the rail.

## 5. Layout

Desktop, 1280 px and up:

```
┌ header: title · zone filter · date range · refresh ──────────────┐
│ 7 indicator cards, 4 per row, in the order of the table above    │
├ left 2/3 ───────────────────┬ right 1/3 ────────────────────────┤
│ Recent transactions (table) │ Needs attention (low stock +      │
│                             │ pending requests, max 5 each)     │
└─────────────────────────────┴───────────────────────────────────┘
```

- Cards are equal weight; no card is larger. Priority comes from position and
  the "Needs attention" rail, not size.
- A card with a non-zero problem count shows a dot and the count in text, never
  colour alone.
- Every card is a link to its filtered list route. The route ships in the shell
  ticket with a shared empty state, so no link is dead.

Tablet, 768–1279 px: cards 2 per row; the two lower panels stack.

Mobile, below 768 px: cards 1 per row, vertical list. Tables collapse to two
columns: item/zone and quantity/status. The "Needs attention" rail moves above
the transactions table.

## 6. Filters

- **Zone:** All zones (default), one zone, or unassigned. It scopes pending,
  approved, dispatched, and outstanding cards, the transactions panel, and the
  pending group in the rail. Stock cards ignore it. Request and transfer records
  always carry a zone, so "unassigned" yields empty zone-scoped results.
- **Date range:** Last 7 days (default), 30 days, 90 days, custom. It scopes the
  transactions panel only.
- Filters persist in the URL as `zone`, `range`, `from`, and `to`, so a view can
  be shared. Reloading the URL restores the same view.
- No per-card filters.

## 7. States

Every card implements all five:

1. **Loading:** skeleton with the card's final height; no spinner.
2. **Empty:** sentence + one action, as in the table above.
3. **Error:** "Could not load <card>. Try again." with a retry button; other
   cards must still render.
4. **Partial:** when one source fails, its card errors alone; the screen does not.
5. **Stale:** data older than 15 minutes shows "Updated <time>" next to refresh.

Refresh is manual plus on-route-focus. No polling.

## 8. Accessibility

- Keyboard: every card and row is reachable; focus visible at 3:1.
- Screen reader: card value read as one string, e.g. "Low stock, 4 items".
- Error and refresh results announced in a polite live region.
- Colour is never the only signal; icons and text carry the state.
- Text contrast meets WCAG AA at both themes once theming exists.

## 9. Data contracts (mock)

```ts
type IndicatorId =
  | "totalItems"
  | "availableStock"
  | "lowStock"
  | "pendingRequests"
  | "approvedRequests"
  | "dispatchedRequests"
  | "outstandingDeliveries";

interface IndicatorValue {
  id: IndicatorId;
  value: number;
  delta?: { value: number; direction: "up" | "down"; periodDays: number };
  status: "ok" | "warning" | "critical";
}

interface IndicatorError {
  id: IndicatorId;
  error: string;
}

type IndicatorResult = IndicatorValue | IndicatorError;

interface TransactionRow {
  id: string;
  occurredAt: string;      // ISO
  itemId: string;
  itemName: string;
  zoneId: string | null;   // null = central
  zoneName: string | null;
  quantity: number;
  direction: "in" | "out" | "adjustment";
}

interface ItemRow {
  id: string;
  sku: string;
  name: string;
  available: number;
  reorderLevel: number;
  unit: string;
}

type RequestStatus =
  | "Submitted"
  | "Under Review"
  | "Approved"
  | "Partially Approved"
  | "Dispatched";

interface RequestRow {
  id: string;
  reference: string;
  zoneId: string;
  zoneName: string;
  status: RequestStatus;
  submittedAt: string;     // ISO
  itemCount: number;
}

interface TransferRow {
  id: string;
  reference: string;
  zoneId: string;
  status: "Approved" | "Partially Approved" | "Dispatched" | "Received";
  dispatchedAt: string | null;
  expectedDeliveryAt: string | null; // required for outstanding deliveries
  receivedAt: string | null;
}

interface DashboardSnapshot {
  generatedAt: string;     // ISO
  zoneFilter: string | "all" | "unassigned";
  dateRange: { from: string; to: string; days: number }; // ISO dates
  indicators: IndicatorResult[]; // exactly one per IndicatorId, in §4 order
  recentTransactions: TransactionRow[]; // max 10, newest first
  attention: { lowStock: ItemRow[]; pending: RequestRow[] }; // max 5 each
}
```

`TransferRow` backs the dispatched and outstanding counts; it is not returned in
the snapshot. A failed indicator is an `IndicatorError` in the same array, and
the snapshot still returns. Narrow with `"error" in result`.

## 10. Acceptance criteria

- [ ] All eight FR-05 elements render from the mock repository: seven cards and
  the transactions panel, with values that match §4.
- [ ] Each card shows loading, empty, error, and partial states when its source
  returns that state; a single failing source leaves the rest usable.
- [ ] Zone and date filters write to the URL and change only the elements named
  in §4 and §6; reloading restores the same view.
- [ ] Every card and rail entry links to a route that exists; the minimal routes
  render the shared filtered empty state.
- [ ] "Needs attention" lists at most five low-stock items and five pending
  requests, sorted by §4.1.
- [ ] Every card, rail entry, and transaction row is keyboard reachable and
  announces a single readable label.
- [ ] Layout matches the three breakpoints in §5, verified at 1440, 1024, 390 px.
- [ ] No branch-level stock appears while `branchStockTracking` is off.
- [ ] `npm run verify` passes; new behavior has tests that failed first.

## 11. Decisions and open items

- This is the Admin-only first spec; Zone and Branch dashboards are #13.
- Card order follows the BRD list, not severity; the attention rail carries
  urgency.
- No charts or deltas in M1. A delta needs a history store that does not exist
  yet.
- Stock cards are central-only and ignore the zone filter. Date range scopes the
  transactions panel only.
- Minimal list routes ship with the dashboard shell so cards never dead-link;
  full list behavior is later work.
- Q-01 (branch stock), Q-03 (allocation policy), Q-04 (procurement) affect card
  definitions; this spec assumes their defaults in `open-questions.md`.
- Expected delivery date for "outstanding deliveries" is required by this spec;
  if the BRD does not mandate it, the transfer model still needs it. Add to the
  data model ticket.
