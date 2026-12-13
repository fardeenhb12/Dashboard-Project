# Open Questions

Every item from BRD §16. Until answered, each is a design toggle — never a
hard-coded assumption. A spec that depends on one names the toggle.

| ID | Question | Why it changes the UI | Default until answered | Owner |
|---|---|---|---|---|
| Q-01 | Do branch offices track their own physical stock, or only record receipts? | Adds or removes a branch inventory screen, and changes the branch dashboard indicators | On — branches track stock; flag `branchStockTracking` | Fardeen |
| Q-02 | Does every request need manager approval, or can inventory officers approve directly? | Changes the approval queue, role visibility, and status transitions | Inventory officer approves; flag `managerApprovalRequired` | Fardeen |
| Q-03 | Allocation by monthly quota, predefined limits, or per-request? | Changes the request form (remaining quota shown) and the approval screen | Per-request; quota UI hidden until configured | Fardeen |
| Q-04 | Is procurement and supplier management in scope, or only recording received stock? | Adds supplier and purchase-order screens, or a single receiving form | Record-only; flag `procurementModule` | Fardeen |
| Q-05 | Is consumption tracked per department or per employee inside a branch? | Adds an issue-to-person step and a consumption report | Off — branch-level only; flag `employeeConsumption` | Fardeen |
| Q-06 | Is there an emergency request path with extra approval? | Adds an urgency field and a separate approval rule | Off; flag `emergencyRequests` | Fardeen |
| Q-07 | Is periodic physical stock counting and discrepancy reporting required? | Adds a stock-count session screen and variance report | Off; flag `stockCounts` | Fardeen |
| Q-08 | Do items support units and pack conversions (1 box = 10 reams)? | Changes item model, quantities, and every quantity input | Single unit per item; flag `packConversions` | Fardeen |

## Decisions

| Date | ID | Answer |
|---|---|---|
| 2026-12-10 | Q-02 | Inventory managers decide directly; approver countersignature stays off (`managerApprovalRequired` = off) |
| 2026-12-10 | Q-03 | Per-request decisions; no quota UI or enforcement |
| 2026-12-10 | Q-04 | Record purchases only (item, quantity, date, reference); no suppliers or purchase orders |
| 2026-12-10 | Q-05 | Item-level only; no issue-to-person or department step |
| 2026-12-10 | Q-06 | No emergency lane; one request flow for everything |
| 2026-12-13 | Q-07 | In scope: periodic count sessions with a variance report, feeding discrepancy resolution (`stockCounts`); shipped in ticket 7 (#100) |
| 2026-12-13 | Q-08 | Out of scope: one unit per item; pack size stays descriptive metadata only (`packConversions` stays off) |
| 2026-12-14 | Q-01 | Branches track their own physical stock; `branchStockTracking` defaults on and the toggle can switch it off per demo |

Every question is answered. Q-01 ships as the `branchStockTracking` toggle, on by
default.

## Rules

- A feature spec lists the Q-IDs it touches.
- An answered question moves to `Decisions` here with a date and the ADR link.
- No screen hard-codes an assumption that contradicts an open question.
