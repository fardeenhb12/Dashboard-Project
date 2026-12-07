# Spec: Admin Dashboard

**Status:** Draft for review
**Milestone:** M1 Core inventory
**BRD:** §6.1 (FR-01 to FR-05), §7.3, §12, §13
**Open questions:** `docs/product/open-questions.md`
**Owner:** Fardeen

## 1. Purpose

Give the Admin Office one screen that answers three questions in under ten
seconds: what do we hold, what needs action, and what moved recently. The
dashboard is a decision surface, not a report — detail lives behind drills.

## 2. Users

| Role | What they need from this screen |
|---|---|
| Admin Inventory Manager | Central stock health, zone demand, replenishment actions |
| Admin Approver | Pending zone requests and their age |
| Auditor / Management | Read-only totals and recent movements |
| System Administrator | Same as auditor, for configuration sanity |

One layout serves all four; actions are hidden when the role lacks permission.

## 3. Scope

In scope: the Admin dashboard route, its eight indicators, zone filter, recent
transactions list, and drill links to existing list screens.

Out of scope: the list screens themselves, charts beyond sparklines, exports,
notifications, forecasting, branch-level inventory.

## 4. Indicators (FR-05)

Every card shows value, label, and a change signal when a comparison period
exists. Definitions are binding:

| Card | Value | Source | Empty state |
|---|---|---|---|
| Total items | Active catalog items | Item catalog | "No items in catalog" + link |
| Available stock | Sum of available units, central only | Stock balance | "No stock recorded" |
| Low stock | Items at or below reorder level | Stock balance + item levels | "All items above reorder level" |
| Pending requests | Zone requests in Submitted or Under Review | Requests | "No requests waiting" |
| Approved requests | Approved or Partially Approved, not dispatched | Requests | "Nothing approved awaiting dispatch" |
| Dispatched requests | Dispatched, not yet received | Transfers | "No stock in transit" |
| Outstanding deliveries | Transfers past expected date without receipt | Transfers | "All deliveries received" |
| Recent transactions | Last 10 ledger entries | Stock ledger | "No movements yet" |

`branchStockTracking` (Q-01) is off in this spec: branch balances never appear.

## 5. Layout

Desktop, 1280 px and up:

```
┌ header: title · zone filter · date range · refresh ──────────────┐
│ 8 indicator cards, 4 per row, in the order of the table above    │
├ left 2/3 ───────────────────┬ right 1/3 ────────────────────────┤
│ Recent transactions (table) │ Needs attention (low stock +      │
│                             │ pending requests, max 5 each)     │
└─────────────────────────────┴───────────────────────────────────┘
```

- Cards are equal weight; no card is larger. Priority comes from position and
  an "Needs attention" rail, not size.
- A card with a non-zero problem count shows a dot and the count in text, never
  colour alone.
- Every card is a link to its filtered list screen.

Tablet, 768–1279 px: cards 2 per row; the two lower panels stack.

Mobile, below 768 px: cards 1 per row, horizontally scrollable? No — vertical
list. Tables collapse to two columns: item/zone and quantity/status. The
"Needs attention" rail moves above the transactions table.

## 6. Filters

- **Zone:** All zones (default), one zone, or unassigned.
- **Date range:** Last 7 days (default), 30 days, 90 days, custom.
- Filters persist in the URL as query params so a view can be shared.
- Changing a filter updates every card and both panels; no per-card filters.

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
type Money = never; // no monetary values in this spec

interface Indicator {
  id: "totalItems" | "availableStock" | "lowStock" | "pendingRequests" |
      "approvedRequests" | "dispatchedRequests" | "outstandingDeliveries";
  value: number;
  delta?: { value: number; direction: "up" | "down"; periodDays: number };
  status: "ok" | "warning" | "critical";
}

interface DashboardSnapshot {
  generatedAt: string;      // ISO
  zoneFilter: string | "all";
  indicators: Indicator[];
  recentTransactions: TransactionRow[]; // max 10
  attention: { lowStock: ItemRow[]; pending: RequestRow[] }; // max 5 each
}
```

A failed indicator is `null` with an error entry; the snapshot still returns.

## 10. Acceptance criteria

- [ ] All eight indicators render from the mock repository with values that
  match their definitions in §4.
- [ ] Each card shows loading, empty, error, and partial states when its source
  returns that state; a single failing source leaves the rest usable.
- [ ] Zone and date filters update the URL and all cards; reloading the URL
  restores the same view.
- [ ] "Needs attention" lists at most five low-stock items and five pending
  requests, sorted by severity then age.
- [ ] Every card and transaction row is keyboard reachable and announces a
  single readable label.
- [ ] Layout matches the three breakpoints in §5, verified at 1440, 1024, 390 px.
- [ ] No branch-level stock appears while `branchStockTracking` is off.
- [ ] `npm run verify` passes; new behavior has tests that failed first.

## 11. Decisions and open items

- Card order follows the BRD list, not severity; the attention rail carries
  urgency.
- No charts in M1. A sparkline needs a history store that does not exist yet.
- Q-01 (branch stock), Q-03 (allocation policy), Q-04 (procurement) affect card
  definitions; this spec assumes their defaults in `open-questions.md`.
- Expected delivery date for "outstanding deliveries" is required by this spec;
  if the BRD does not mandate it, the transfer model still needs it. Add to the
  data model ticket.
