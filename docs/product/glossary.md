# Glossary

One term per thing. Specs, tickets, code, and UI copy use these words exactly.

| Term | Meaning |
|---|---|
| Admin Office | Top level. Holds central inventory, approves zone replenishment, allocates stock. |
| Zone Office | Regional level. Holds zone stock, fulfills branch requests, requests from admin. |
| Branch Office | Local level. Requests stationery from its assigned zone; records receipts. |
| Assigned zone | The zone office a branch belongs to. Every branch has exactly one. |
| Request | A formal ask for items from a lower office to the next level up. |
| Replenishment request | A zone's request to admin for stock it cannot supply itself. |
| Partial approval | Approving fewer units than requested, with a reason. |
| Reservation | Stock set aside for an approved request, not yet dispatched. |
| Dispatch | Stock leaving the sending office. |
| Receipt | The receiving office confirming the quantity that actually arrived. |
| Discrepancy | A mismatch between dispatched and received quantity, or damaged stock. |
| Stock adjustment | A manual correction to a balance, always with a reason and a user. |
| Stock ledger | The append-only record of every inventory movement. |
| SKU / item code | The unique identifier for a catalog item. |
| Unit of measurement | The unit a quantity is expressed in (ream, box, piece). |
| Reorder level | The balance at which an item becomes low-stock and needs replenishment. |
| Minimum stock level | The floor a balance should not drop below without a flag. |
| Worklog | `npm run worklog`, one line per merged PR, generated from git history. |
| Ticket | A GitHub issue with acceptance criteria and a spec link. |
| Protected path | A file whose PR needs the `human-approved` label; listed in `CONTRIBUTING.md`. |
