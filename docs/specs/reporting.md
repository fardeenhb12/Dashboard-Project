# M3 Reporting: inventory, requests, and audit

Status: **plan only, nothing built.** Scope covers BRD §10 reports, FR-31…FR-36, and the
KPI list in BRD §13. Every screen reads existing data; no new workflow commands.

## Intent

Management and auditors need to answer four questions without reading raw events:

1. What stock do we hold, where, and what is at risk?
2. What did each office consume or receive over a period?
3. How are requests performing: approval, fill, cycle time, exceptions?
4. Who changed what, and why?

## Scope

### Reports

| Report | Source | Grouping |
|---|---|---|
| Inventory by office (central, zone, branch where tracking is on) | balances + item catalog | office → item |
| Item-wise stock across offices | balances | item → office |
| Low stock | balances vs reorder level | office, severity |
| Request history | requests + events | status, office, kind, date |
| Pending / overdue requests | requests (status + age) | office, age bucket |
| Distribution | dispatched requests | sending office, receiving office, period |
| Consumption | receipts at tracked offices | office, item, month |
| Stock adjustments | ledger rows `adjustment` + `release` | office, item, reason |
| Audit trail | events + ledger | actor, request, period |

### Filters

Date range (from/to), office or zone, branch (where enabled), item, category, status, kind.
Filters live in the URL, same pattern as the dashboard.

### Exports

- **CSV download** for every report: client-side Blob, no dependency, one file per report.
- **Print view** (browser print to PDF) for the current filtered table.
- Real Excel/PDF generation is **not** in this milestone: no library, no server.

### KPIs

Compute from stored timestamps, show on the reports landing page:

- Average processing time: submitted → decided.
- Average fulfilment time: submitted → dispatched, and submitted → completed.
- % fulfilled in full: completed with `received = requested`.
- % within target: needs a target per office; **decision needed**.
- Pending and overdue count: age threshold per status; **decision needed**.
- Stockout frequency: item-months where available = 0.
- Adjustment/discrepancy rate: adjustment + release rows per 100 movements.
- Monthly consumption by office.
- Stock utilisation: reserved+dispatched / (available+reserved+dispatched).
- Replenishment efficiency: replenishments completed within target.

## Data gaps

- **Category** is on no item today (`ItemRow` has id, sku, name, unit, available, reorderLevel).
  Needed for the category filter and item-wise grouping. Options: extend the fixture and item model
  (preferred, 1 field) or drop the filter.
- **Expected delivery date** is missing, so "on time" and "overdue delivery" cannot be computed.
  `admin-dashboard.md` already flags this. Needs a transfer model field.
- **Branch balances** exist only when Q-01 is on; branch reports must say "tracking off" instead of
  showing zeros.
- **Period consumption** is only derivable at offices that post receipts (zones/admin today).

## Screens

- `/reports` — report picker with the six KPIs as cards and the filtered table below.
- Tabs per report, filters in the URL, CSV button, print button.
- Empty state names the missing prerequisite (for example "no branch tracking" or "no rows in
  range") instead of "nothing to show".

## Non-goals

- Forecasting and demand planning (M4).
- Server-side export, scheduled reports, email delivery.
- New workflow behaviour or schema beyond the two gaps above.

## Proposed tickets

| Order | Ticket | Spec |
|---|---|---|
| 1 | `feat: extend items with category and transfers with expected date` | Data gaps |
| 2 | `feat: report queries and KPI calculations` (pure functions + tests) | Reports, KPIs |
| 3 | `feat: reports shell with URL filters, CSV, and print` | Screens, Exports |
| 4 | `feat: inventory and low-stock reports` | Reports |
| 5 | `feat: request, distribution, and consumption reports` | Reports |
| 6 | `feat: adjustment and audit reports` | Reports, Audit |

Tickets 3–6 shipped together as #83: the shell, filters, CSV, and all six tables share one screen.

## Decisions taken (2026-12-10)

1. **On time** = submitted → dispatched in 7 days or less.
2. **Overdue** = not dispatched 7 days after submission (one rule, same target).
3. **Category** = the BRD's seven-value fixed list: Paper and notebooks, Pens and pencils, Printing
   supplies, Files and folders, Desk accessories, Office consumables, Other.
4. **Exports** = CSV download plus the browser print dialog; no XLSX or PDF library.

## Acceptance

- [ ] Every BRD §10 report has a screen, a URL filter set, an empty state, and CSV.
- [ ] KPI values are computed from stored timestamps only, never typed in.
- [ ] Auditors and Admin see all offices; a branch sees only its own rows.
- [ ] `npm run verify` passes; every query function has unit tests.
