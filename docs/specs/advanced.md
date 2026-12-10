# M4 Advanced: catalog, stock control, policies, and configuration

Status: **plan only, nothing built.** Covers BRD §9 modules 2, 3, 4, 8, the Phase 4 list in
BRD §14, and the Phase 1 gaps that M1 never picked up (item management, user/office directory).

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
| Q-02 `managerApprovalRequired` | off | Decision becomes a proposal until an Approver countersigns |
| Q-03 allocation quota | unset | Per-item monthly quota shown in the form and enforced on submit |
| Q-04 `procurementModule` | off | Approved replenishment can become a purchase record |
| Q-05 `employeeConsumption` | off | Issue-to-person step after receipt |
| Q-06 `emergencyRequests` | off | Urgency flag with expedited approval rule |
| Q-07 `stockCounts` | off | Count sessions feeding discrepancy resolution |
| Q-08 `packConversions` | off | Pack/box quantities converted to units |

Each "on" behaviour changes an existing spec and needs its own ticket and spec patch. Q-02, Q-03,
Q-04, Q-05, Q-06 are **blocked on answers**; Q-01 is already implemented end to end and only needs
the toggle surfaced; Q-07 and Q-08 are new flows.

## Other advanced items

- **Procurement records** (Q-04): purchase record per replenishment, supplier optional, no buying
  integration. Depends on the Q-04 answer.
- **Demand forecasting** (BRD Phase 4): simple moving average over completed requests per item, no
  ML, shown as a reference line on consumption charts. Depends on M3 consumption data.
- **Multi-dispatch** (OD-8): split shipments per request. Explicitly deferred in
  `request-workflow.md`; needs a batch model and per-batch receipt. Do not start without a decision.
- **Email notifications**: an adapter interface behind the existing notices, disabled by default,
  mock transport only. No provider integration in the demo.
- **Role administration**: extend the actor directory editor so Sys Admin can add a person and
  assign a role and office; no authentication.

## Non-goals

- Real authentication, passwords, sessions (out of scope for the demo).
- Real procurement, supplier portals, or ERP integration.
- Anything requiring a server or database.

## Proposed tickets

| Order | Ticket | Depends on |
|---|---|---|
| 1 | `feat: item management with category and stock policy fields` | — |
| 2 | `feat: office and actor directory screens` | — |
| 3 | `feat: stock adjustment with reason and before/after audit` | 1 |
| 4 | `feat: settings surface for policy toggles` | — |
| 5 | `feat: branch stock tracking toggle end to end` | 4 |
| 6 | `feat: allocation quota (Q-03)` | 4, answer |
| 7 | `feat: manager countersignature (Q-02)` | 4, answer |
| 8 | `feat: emergency request lane (Q-06)` | 4, answer |
| 9 | `feat: procurement records (Q-04)` | 4, answer |
| 10 | `feat: employee consumption issue (Q-05)` | 4, answer |
| 11 | `feat: stock count sessions (Q-07)` | 3 |
| 12 | `feat: pack conversions (Q-08)` | 1 |
| 13 | `feat: email notification adapter (mock)` | — |
| 14 | `feat: consumption forecast line` | M3 consumption report |

## Decisions needed before tickets are cut

1. Q-02, Q-03, Q-04, Q-05, Q-06 answers (see `docs/product/open-questions.md`).
2. Does item management belong to Admin only, or can a zone add items?
3. Stock adjustments: Admin-only, or zone inventory managers for their own office?
4. Directory editing: in scope for the demo, or read-only?
5. Multi-dispatch (OD-8) — still no? If yes, it needs its own spec first.

## Acceptance

- [ ] Items can be created, edited, deactivated; deactivated items cannot enter a new draft but
      existing lines stay shippable (already the rule in `request-workflow.md` §12).
- [ ] Every toggle defaults to the documented value and states its effect in one sentence.
- [ ] Adjustments are reasoned, audited, and never delete ledger history.
- [ ] Each shipped toggle has a spec section and tests for on and off.
- [ ] `npm run verify` passes.
