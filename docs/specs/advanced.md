# M4 Advanced: catalog, stock control, policies, and configuration

Status: **in progress.** Tickets 1–3 shipped on 2026-12-10 and 2026-12-13 (item management,
office/actor directory, reasoned stock adjustment). Covers BRD §9 modules 2, 3, 4, 8, the Phase 4
list in BRD §14, and the Phase 1 gaps that M1 never picked up (item management, user/office
directory).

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
| Q-01 `branchStockTracking` | off | Branch receipt posts a branch balance and ledger row (already modelled) |
| Q-02 `managerApprovalRequired` | off — **answered: stays off** | Not built; managers decide directly |
| Q-03 allocation quota | unset — **answered: per-request** | Not built; no quota |
| Q-04 `procurementModule` | off — **answered: record purchases only** | Purchase record with item, quantity, date, reference; no suppliers |
| Q-05 `employeeConsumption` | off — **answered: item-level only** | Not built |
| Q-06 `emergencyRequests` | off — **answered: stays off** | Not built |
| Q-07 `stockCounts` | off — **answered: in scope** | Count sessions feeding discrepancy resolution |
| Q-08 `packConversions` | off — **answered: out of scope** | Not built; one unit per item, pack size is descriptive |

Q-01 is already implemented end to end and only needs the toggle surfaced. Q-04 ships as purchase
records. Q-07 is now in scope and ships with ticket 7; Q-08 is answered "out of scope" and its
ticket is dropped. Q-02, Q-03, Q-05, Q-06 are answered "off" and are not built.

## Other advanced items

- **Procurement records** (Q-04): purchase record per replenishment, supplier optional, no buying
  integration. Depends on the Q-04 answer.
- **Demand forecasting** (BRD Phase 4): simple moving average over completed requests per item, no
  ML, shown as a reference line on consumption charts. Depends on M3 consumption data.
- **Multi-dispatch** (OD-8): answered **no** on 2026-12-10 — one dispatch per request stays.
- **Email notifications**: an adapter interface behind the existing notices, disabled by default,
  mock transport only. No provider integration in the demo.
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
| 4 | `feat: settings surface for policy toggles` | — | next (#94) |
| 5 | `feat: branch stock tracking toggle end to end` | 4 | open |
| 6 | `feat: purchase records for central stock (Q-04)` | 4 | open |
| 7 | `feat: stock count sessions (Q-07)` | 3 | open — Q-07 answered yes |
| 8 | `feat: pack conversions (Q-08)` | 1 | dropped — Q-08 answered no |
| 9 | `feat: email notification adapter (mock)` | — | open |
| 10 | `feat: consumption forecast line` | M3 consumption report | open |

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

## Acceptance

- [x] Items can be created, edited, deactivated; deactivated items cannot enter a new draft but
      existing lines stay shippable (already the rule in `request-workflow.md` §12).
- [ ] Every toggle defaults to the documented value and states its effect in one sentence.
- [x] Adjustments are reasoned, audited, and never delete ledger history.
- [ ] Each shipped toggle has a spec section and tests for on and off.
- [x] `npm run verify` passes.
