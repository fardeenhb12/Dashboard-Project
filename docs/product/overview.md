# Product Overview

Distilled from `BRD.txt`. Keep this page short; details live in the BRD.

## What the system does

Centralized stationery and office inventory management across three office
levels. Requests move up the hierarchy; stock moves down.

```
Branch Office  →  Zone Office  →  Admin Office     (requests)
Admin Office   →  Zone Office  →  Branch Office     (stock)
```

A branch requests from its zone. A zone fulfills from stock or requests
replenishment from admin. Admin controls central stock and procurement.

## Roles

| Role | Level | Main job |
|---|---|---|
| System Administrator | All | Users, roles, office hierarchy, settings |
| Admin Inventory Manager | Admin | Central stock, zone requests, allocation |
| Admin Approver | Admin | Approve or reject per rules |
| Zone Inventory Manager | Zone | Zone stock, branch requests, admin requests |
| Zone Approver | Zone | Approve branch requests |
| Branch Requester | Branch | Catalog, create and track requests |
| Branch Receiver | Branch | Confirm delivery, report discrepancies |
| Auditor / Management | All | Read-only records and reports |

## Request statuses

Draft, Submitted, Under Review, Approved, Partially Approved, Rejected,
Awaiting Stock, Ready for Dispatch, Dispatched, Partially Received, Received,
Completed, Cancelled.

## Core screens

1. Role-specific dashboard (FR-01 to FR-05).
2. Stationery catalog and item management.
3. Inventory by office, with balances: available, reserved, dispatched,
   received, damaged.
4. Request creation, approval, and rejection.
5. Stock transfer, dispatch, and receipt confirmation.
6. Replenishment and procurement records.
7. Reports and exports.
8. Audit trail and request timeline.

## Dashboard indicators (FR-05)

Total stationery items, available stock, low-stock items, pending requests,
approved requests, dispatched requests, outstanding deliveries, recent
inventory transactions.

## KPIs

Average request processing time, average fulfillment time, percentage fulfilled
in full, percentage fulfilled on time, pending and overdue count, stockout
frequency, inventory accuracy, adjustment/discrepancy rate, monthly consumption
by office, stock utilization and replenishment efficiency.

## Open assumptions

BRD §16 lists eight unresolved policy questions. They are tracked in
`open-questions.md` and must be treated as configurable toggles, not guesses.
