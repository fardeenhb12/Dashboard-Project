# M4 Advanced: catalog, stock control, policies, and configuration

Status: **feature-complete for the demo.** Tickets 1–7, 9, and 10 shipped; ticket 5 folded into 4;
ticket 8 dropped by the Q-08 answer. Covers BRD §9 modules 2, 3, 4, 8, the Phase 4 list in BRD
§14, and the Phase 1 gaps that M1 never picked up (item management, user/office directory).

## Intent

M1–M3 assume a fixed catalog, fixed offices, fixed approvals, and fixed toggles. M4 makes those
configurable, and adds the two control features the request workflow refers to but does not own:
stock adjustments and procurement records.

## Phase 1 gaps (do these first)

| Gap | Today | Required |
|---|---|---|
| Item management (FR-06/07) | Items are fixture rows: id, sku, name, unit, available, reorder level | Create/update/deactivate, category, description, pack size, min and max levels, active flag |
| Office and user directory | Offices generated from `zones.ts`; actors generated from them | Read-only directory screens; Sys Admin can add a branch or a user |
| Stock adjustment (FR-11) | Only via discrepancy resolution and ledger `adjustment` rows | Authorized adjustment with mandatory reason and before/after values |

Item management changes the item model used by every screen. It must ship before M3's category
filter is meaningful, and before reports can group by category.

## Policy toggles (Q-01…Q-08)

One settings surface, persisted like the demo actor, with the spec default until answered.

| Toggle | Default | M4 behaviour when on |
|---|---|---|
| Q-01 `branchStockTracking` | on — **answered: branches track stock** | Branch receipt posts a branch balance and ledger row; the toggle can switch it off |
| Q-02 `managerApprovalRequired` | off — **answered: stays off** | Not built; managers decide directly |
| Q-03 allocation quota | unset — **answered: per-request** | Not built; no quota |
| Q-04 `procurementModule` | off — **answered: record purchases only** | Purchase record with item, quantity, date, reference; no suppliers |
| Q-05 `employeeConsumption` | off — **answered: item-level only** | Not built |
| Q-06 `emergencyRequests` | off — **answered: stays off** | Not built |
| Q-07 `stockCounts` | off — **answered: in scope** | Count sessions feeding discrepancy resolution (ticket 7) |
| Q-08 `packConversions` | off — **answered: out of scope** | Not built; one unit per item, pack size is descriptive |

Q-01 is answered (branches track stock) and defaults on; the settings toggle can
switch it off. Q-04 ships as purchase records (ticket 6). Q-07 ships as stock counts
(ticket 7), still behind its default-off toggle. Q-08 is answered "out of scope" and
its ticket is dropped. Q-02, Q-03, Q-05, Q-06 are answered "off" and are not built.

### Settings surface (ticket 4)

- Route `/settings`, header link "Settings". Only a System Administrator sees the controls; the
  same demo-actor gate as the catalog, not access control.
- Choices persist in `localStorage` under `stationery.settings.v1` and seed from the defaults
  above. "Reset demo data" restores them.
- Q-01 is live and defaults on: the saved value seeds branch views, so a branch receipt posts a
  balance and a ledger row unless the toggle is switched off. A `stock=on` or `stock=off` URL param
  still overrides the saved default for that view, which keeps drilled report links stable.
- Q-07 is live too: it gates the stock-counts screen, and the settings page is the only place to
  switch counts on. Email notifications have their own toggle (ticket 9), default off. Answered,
  decided, and out-of-scope questions are listed read-only with their one-line effect, including
  Q-04 now that purchases ship.

### Purchase records (ticket 6, Q-04)

- Route `/purchases`, header link "Purchases". Only an Admin Inventory Manager records purchases;
  zone managers request replenishment instead. No suppliers, purchase orders, or buying
  integration.
- A purchase is **received stock**, so recording it posts central stock immediately: the selected
  item's `admin` balance rises by the quantity and the ledger gains one `purchase` row carrying
  before and after. Ledger history is never rewritten.
- Fields: item (active catalog only), whole quantity above zero, purchase date (real, not in the
  future), reference. Refusals: `forbidden_role`, `not_found`, `quantity_out_of_range`,
  `reference_required`, `date_invalid`.
- The purchases table lists date, item, quantity, balance before → after, reference, and who
  recorded it. The stock ledger renders the row as "Purchase".
- Q-04 is not a switch: the toggle would gate supplier and purchase-order features, which are out
  of scope, so the settings screen lists it as a decided policy instead of a dead control.

### Stock counts (ticket 7, Q-07)

- Route `/stock-counts`, header link "Stock counts". Same role boundary as adjustments: Admin
  Inventory Manager for central stock, Zone Inventory Manager for their own zone.
- The screen is gated by the Q-07 setting (default off). When off it explains how to switch counts
  on and records nothing.
- One completion is one session. The form lists every catalog item with its expected available
  balance and a counted box; blank rows are skipped, and at least one counted quantity is required.
- Completing the count stores the session (expected, counted, variance per line) and posts one
  `adjustment` ledger row per non-zero variance with reason "Stock count variance" and
  before/after. Older ledger rows are never rewritten, and there is no approval step.
- Refusals: `forbidden_role`, `not_found` (unknown item), `quantity_out_of_range` (negative or
  fractional), `count_empty`.
- Session history lists when, office, items counted, variances, and who counted.

### Email notifications (ticket 9)

- The in-app notices stay the source; `emailFor(notice)` turns one notice into one deterministic
  message (id, office address, subject, body, time) and `EmailTransport` is the send interface.
- The demo ships `createMockEmailTransport` only: it collects sends in memory and returns a copy.
  There is no provider, no persistence, and nothing leaves the browser.
- Behind an `emailNotifications` setting, default off. When on, the Notices screen offers a "send
  mock emails" action for the visible notices and lists the resulting outbox with an explicit
  mock-transport line. When off, it says email is off and sends nothing.
- The action is user-triggered rather than automatic: the demo has no background sender, and a
  button makes the simulated delivery visible instead of pretending a provider exists.

### Consumption forecast (ticket 10)

- `consumptionForecast(requests, filters, window = 3)` builds on the consumption rows: per office
  and item it keeps the last `window` months of received quantities, averages them, and names the
  next calendar month.
- The consumption report renders a mini bar chart per office and item with a dashed reference line
  at the forecast. The caption states the window and that it is a moving average; there is no ML,
  seasonality, or reorder automation.
- Forecast quantities are rounded to whole units, matching every other quantity in the demo.

## Other advanced items

- **Procurement records** (Q-04): shipped in ticket 6 as record-only purchases that post central
  stock. No suppliers or buying integration.
- **Demand forecasting** (BRD Phase 4): shipped in ticket 10 as a 3-month moving-average reference
  line on the consumption report. No ML.
- **Multi-dispatch** (OD-8): answered **no** on 2026-12-10 — one dispatch per request stays.
- **Email notifications**: shipped in ticket 9 as an adapter plus mock transport behind the
  notices, default off. No provider integration in the demo.
- **Role administration**: extend the actor directory editor so Sys Admin can add a person and
  assign a role and office; no authentication.

## Non-goals

- Real authentication, passwords, sessions (out of scope for the demo).
- Real procurement, supplier portals, or ERP integration.
- Anything requiring a server or database.

## Proposed tickets

| Order | Ticket | Depends on | Status |
|---|---|---|---|
| 1 | `feat: item management with category and stock policy fields` | — | shipped #88 |
| 2 | `feat: read-only office and actor directory screens` | — | shipped #90 |
| 3 | `feat: stock adjustment with reason and before/after audit` | 1 | shipped #92 |
| 4 | `feat: settings surface for policy toggles` | — | shipped #96 |
| 5 | `feat: branch stock tracking toggle end to end` | 4 | shipped with #96 |
| 6 | `feat: purchase records for central stock (Q-04)` | 4 | shipped #98 |
| 7 | `feat: stock count sessions (Q-07)` | 3 | shipped #100 |
| 8 | `feat: pack conversions (Q-08)` | 1 | dropped — Q-08 answered no |
| 9 | `feat: email notification adapter (mock)` | — | shipped #102 |
| 10 | `feat: consumption forecast line` | M3 consumption report | shipped #104 |

## Decisions taken (2026-12-10)

1. Q-02 off — inventory managers decide directly.
2. Q-03 — per-request, no quota.
3. Q-04 — purchase records only, no suppliers.
4. Q-05 — item-level tracking only.
5. Q-06 — no emergency lane.
6. **Items** — only Admin (Inventory Manager) creates, edits, and deactivates items.
7. **Adjustments** — Admin Inventory Manager for central stock, Zone Inventory Manager for their own
   zone; mandatory reason and before/after ledger values.
8. **Directory** — read-only; no editing in the demo.
9. **OD-8** — one dispatch per request; split shipments stay out.

Decisions taken 2026-12-13:

10. **Q-07** — in scope; count sessions feed discrepancy resolution (ticket 7).
11. **Q-08** — out of scope; one unit per item, pack size stays descriptive.
12. **Purchases** — recording posts central stock immediately; Admin Inventory Manager only.
13. **Stock counts** — completing a count auto-posts reasoned variance adjustments.

## Acceptance

- [x] Items can be created, edited, deactivated; deactivated items cannot enter a new draft but
      existing lines stay shippable (already the rule in `request-workflow.md` §12).
- [x] Every toggle defaults to the documented value and states its effect in one sentence.
- [x] Adjustments are reasoned, audited, and never delete ledger history.
- [x] Purchases post central stock, carry a reference, and never rewrite ledger history.
- [x] Stock counts store a session and post only variances, each reasoned and before/after.
- [x] Email is an adapter plus mock transport, off by default, and never leaves the browser.
- [x] The forecast is a moving average with a reference line, not a model.
- [x] Each shipped toggle has a spec section and tests for on and off.
- [x] `npm run verify` passes.
