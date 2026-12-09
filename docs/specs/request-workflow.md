# Spec: Request workflow — Branch → Zone, Zone → Admin

**Status:** Draft for approval
**Issue:** #38
**Milestone:** M2 Request workflow
**BRD:** §3, §4.2–4.4, §5, §6.3–6.5, §7.1–7.4, §8 (BR-01–BR-12), §12
**Open questions:** Q-01 … Q-08 (`docs/product/open-questions.md`)
**Owner:** Fardeen
**Reads with:** `docs/specs/admin-dashboard.md`, `docs/specs/office-dashboards.md`

## 1. Purpose

The dashboards show requests. This spec defines the write side: how a request is
created, reviewed, approved, partially approved, rejected, cancelled, reserved,
dispatched, received, and closed — at both levels of the hierarchy.

Two kinds, one workflow:

| Kind | From | To | Created by | Decided by |
|---|---|---|---|---|
| Branch request | Branch Office | its assigned Zone Office | Branch Requester | Zone Approver or Zone Inventory Manager |
| Replenishment request | Zone Office | Admin Office | Zone Inventory Manager | Admin Approver or Admin Inventory Manager |

Both are one entity with `kind = "branch" | "replenishment"`. A branch never
targets Admin directly (BR-03, BR-04, §4.1). Every request carries the full
BRD §12 status set; nothing here is a renamed subset.

The workflow must hold four promises under concurrent use:

1. A unit of stock is reserved by at most one request at a time.
2. No request changes state without an actor, an office, a time, and — where the
   BRD asks for one — a reason.
3. The status shown is computed from recorded facts, never typed in by a screen.
4. A user acts only inside their office scope and role (BR-12).

## 2. Scope

In scope: request creation and editing, submission, review, approval, partial
approval, rejection, amendment, cancellation, reservation and release,
dispatch preparation and confirmation, receipt and discrepancy resolution, the
replenishment variant, the audit timeline, the permission matrix, the Q-toggle
behaviour named in §13, and the data contracts in §11.

Out of scope: implementation code and any change to existing dashboard files;
real authentication and server-side enforcement; procurement and supplier
records (Q-04 default); reports, exports and forecasting; stock counts (Q-07);
employee-level consumption (Q-05); emergency requests (Q-06); pack conversions
(Q-08); multiple dispatch batches per request (OD-8); multi-step manager approval
(Q-02 is off by default, see §13).

**Demo behaviour (binding for the build).** There is no authentication. The
acting role and office come from the existing demo selector in
`docs/specs/office-dashboards.md` and the UI must label it *Demo view · synthetic
data · not access control*. Write actions persist for the demo session and
survive a reload; a labelled **Reset demo data** action restores the fixtures.
The mechanism (memory store, `localStorage`, a mock service worker) is the
implementer's call.

## 3. Roles and permissions

Binding matrix. A user acts only in the office named in the column.

| Action | Br. Requester | Br. Receiver | Zone Approver | Zone Inv. Mgr | Admin Approver | Admin Inv. Mgr | Auditor | Sys Admin |
|---|---|---|---|---|---|---|---|---|
| View catalog | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Create branch request | ✓ | — | — | — | — | — | — | — |
| Create replenishment request | — | — | — | ✓ | — | — | — | — |
| Edit or discard own draft | ✓ | — | — | ✓ | — | — | — | — |
| Submit own draft | ✓ | — | — | ✓ | — | — | — | — |
| Start review | — | — | ✓ | ✓ | ✓ | ✓ | — | — |
| Approve / partial / amend / reject | — | — | ✓ | ✓ | ✓ | ✓ | — | — |
| Cancel before dispatch | ✓ own request | — | — | ✓ own request or incoming | — | ✓ incoming | — | — |
| Prepare or confirm dispatch | — | — | — | ✓ | — | ✓ | — | — |
| Confirm receipt | — | ✓ own branch | ✓ zone | ✓ | — | — | — | — |
| Record or resolve discrepancy | — | ✓ | ✓ | ✓ | — | — | — | — |
| Reserve / release stock | — | — | — | ✓ | — | ✓ | — | — |
| View request and timeline | own branch | own branch | own zone | own zone | all | all | all | all (read-only) |

Rules:

- **Office scope.** Branch user → own branch only. Zone user → own zone and the
  branches assigned to it. Admin user → all zones and central. Auditors and the
  System Administrator see everything and change nothing.
- **Not found, not forbidden.** A record outside the actor's office returns
  not-found, so IDs cannot be probed for existence.
- **No self-approval** (OD-6). The creator of a request can never decide it,
  even with an approver role. Another user with the same role can.
- **No implied rights.** The System Administrator configures users and settings;
  that grants no approval, reservation, or dispatch authority.
- **Approver scope.** Zone Approvers decide branch requests *incoming to their own
  zone*. Admin Approvers decide replenishment requests only.
- **`managerApprovalRequired` (Q-02)** is off: inventory managers decide
  directly, as in the matrix. If Q-02 is answered "on", a decision becomes a
  proposal until a matching Approver role countersigns; that variant needs a
  spec update and is not built now.

## 4. Statuses

### 4.1 The thirteen statuses

| Status | Means | Terminal |
|---|---|---|
| Draft | Created, not submitted. Editable, discardable, no reference number yet. | No |
| Submitted | Submitted, undecided, no approver has picked it up. | No |
| Under Review | An approver started reviewing; still undecided. | No |
| Approved | Every requested unit approved, every approved unit reserved. | No |
| Partially Approved | At least one unit approved but not the full request, every approved unit reserved. | No |
| Rejected | Decided with zero approved units. Reason mandatory. | Yes |
| Awaiting Stock | Approved units exceed what could be reserved; the excess is not shippable. | No |
| Ready for Dispatch | Fully reserved and a dispatch note is prepared but not sent. | No |
| Dispatched | Stock left the sending office; nothing received yet. | No |
| Partially Received | Receipt confirmed for less than was dispatched (a shortage). | No |
| Received | Everything dispatched was confirmed, but a discrepancy is still open. | No |
| Completed | Received and every discrepancy closed; balances posted. | Yes |
| Cancelled | Cancelled before dispatch. Reason mandatory. | Yes |

`Received` is observable only when a discrepancy needs resolution. With no
discrepancy, confirming receipt and completing the request are one action, and
both events are logged.

### 4.2 Status is a projection, not a field

Status is computed from recorded facts, in this order, first match wins. No
action sets it directly.

| # | Condition | Status |
|---|---|---|
| 1 | `cancelledAt` is set | Cancelled |
| 2 | `submittedAt` is null | Draft |
| 3 | decided and total approved = 0 | Rejected |
| 4 | not decided, review not started | Submitted |
| 5 | not decided, review started | Under Review |
| 6 | dispatched, nothing received | Dispatched |
| 7 | dispatched, received total < dispatched total | Partially Received |
| 8 | dispatched, all received, open discrepancy | Received |
| 9 | dispatched, all received, no open discrepancy | Completed |
| 10 | dispatch prepared, not sent, fully reserved | Ready for Dispatch |
| 11 | reserved total < approved total | Awaiting Stock |
| 12 | approved total = requested total | Approved |
| 13 | otherwise (approved total > 0) | Partially Approved |

Invariants, asserted in tests after every command:

```
0 ≤ reserved ≤ approved ≤ requested        (per line)
0 ≤ received ≤ dispatched ≤ reserved       (per line)
damaged ≤ received                         (per line)
status === deriveStatus(facts)
office.available ≥ 0
office.reserved === Σ open reservations
```

### 4.3 Transitions

| From | To | Trigger | Actor | Guard |
|---|---|---|---|---|
| — | Draft | Create | Requester | In-scope catalog item, quantity ≥ 1 |
| Draft | Submitted | Submit | Creator | ≥ 1 line; justification per OD-5; reference assigned |
| Draft | (discarded) | Discard | Creator | Logged; no reference consumed |
| Submitted | Under Review | Start review | Approver | Incoming request |
| Submitted, Under Review | Approved, Partially Approved, Rejected | Decide | Approver | Reasons per §5 |
| Submitted, Under Review | Cancelled | Cancel | Requester office | Reason |
| Submitted, Under Review | Awaiting Stock | Decide with over-approval exception | Approver with exception right | Mandatory reason |
| Approved, Partially Approved | Ready for Dispatch | Prepare dispatch | Fulfilling inventory manager | Fully reserved |
| Ready for Dispatch | Approved, Partially Approved | Cancel preparation | Fulfilling inventory manager | Note discarded, reservation kept |
| Awaiting Stock | Approved, Partially Approved | Reserve available, or amend down | Fulfilling inventory manager | Stock exists, or approved quantity reduced with reason |
| Approved, Partially Approved, Awaiting Stock, Ready for Dispatch | Approved, Partially Approved, Rejected | Amend down | Approver | Reason; releases stock |
| Approved, Partially Approved, Awaiting Stock, Ready for Dispatch | Cancelled | Cancel | Requester or fulfilling office | Reason; releases stock |
| Ready for Dispatch | Dispatched | Confirm dispatch | Fulfilling inventory manager | Ships every reserved unit |
| Dispatched | Partially Received, Received | Confirm receipt | Receiving office | Receipt ≤ dispatched |
| Partially Received | Received | Confirm remaining, or record shortage | Receiving office | Discrepancy remains open |
| Received | Completed | Resolve discrepancy | Receiving inventory manager | Reason; posts adjustment |
| Received, no discrepancy | Completed | (same action as receipt) | Receiving office | — |

Rejected, Completed, and Cancelled are final. A cancelled or rejected reference
is never reused, and no final request can be opened again.

## 5. Approval, partial approval, rejection

**Queue.** Incoming requests of the right kind in Submitted or Under Review, for
the actor's office, oldest submission first, then reference.

**Detail.** Reference, source office, raised by, submitted at, justification,
one line per item with requested quantity, available and already-reserved stock
at the fulfilling office, and the timeline so far.

**Decision payload.** Per line: `approvedQuantity` from 0 to requested, and a
`reason` that is mandatory whenever `approvedQuantity < requestedQuantity`
(FR-19). One optional overall comment.

Outcomes:

- **Approved** — every line approved at the requested quantity.
- **Partially Approved** — total approved > 0 and at least one line below its
  request. The request shows *"5 requested, 3 approved — 2 short: reason"*.
- **Rejected** — total approved 0. Reason mandatory (BR-07), shown to the
  requester in the timeline.

Rules:

- Approving more than requested is refused (`approval_exceeds_request`).
- A decision, its reservations, the status change, and its events commit
  together or not at all.
- No decision on a cancelled, dispatched, received, or completed request.
- **Amendment before dispatch.** An approver may reduce approved quantities on an
  approved request until it is dispatched, with a reason; the reduction releases
  the stock. Increasing after the decision is not allowed — the unapproved
  remainder needs a new request (OD-4).
- **Over-approval.** Approving beyond available stock is possible only with the
  exception right, a mandatory reason, and FR-12's recorded exception; the
  unreserved excess puts the request in Awaiting Stock. Without that right, the
  approver must reduce the quantity or reject (OD-1).
- **Self-approval** is refused (`self_approval`), as is acting outside scope
  (not-found) and a stale version (`stale_version`, reload and reapply).
- **Requesting the shortfall.** From a partially approved branch request the zone
  can raise a replenishment request prefilled with the unapproved quantities; the
  two records link to each other. The link is informational: stock arrival does
  not automatically change the branch request (§15, decision 10).

## 6. Reservation

A reservation sets stock aside for an approved request before it moves. It is not
a stock movement and creates no transfer.

**When.** Immediately inside the decision, per line, in line order:
`reserve = min(approved − alreadyReserved, available at the fulfilling office)`.
The fulfilling office is the zone for a branch request and Admin for a
replenishment request.

**Effect.** `available −q`, `reserved +q` at the fulfilling office, plus one
append-only ledger entry (`reserve`) naming the request, line, actor, and time.

**Never.** Reserve more than available (FR-12). Reserved units belong to exactly
one request; two requests cannot hold the same unit.

**Release triggers**, each releasing `reserved −q`, `available +q`, and logging a
`release` entry with a reason:

- cancellation before dispatch;
- an amendment that lowers approved quantities;
- the approved quantity at dispatch being less than reserved — impossible by
  §4.3, which ships every reserved unit, so this only happens through amendment;
- an explicit manual release by a fulfilling inventory manager (reason required).

Reserved units become dispatched at confirmation: `reserved −q`, `dispatched +q`
at the sending office, logged as `dispatch`.

**Ordering under scarcity.** Reservations are taken greedily at decision time, so
an earlier decision always wins; a bulk *Reserve available* action serves requests
in decision-time order, then reference. Holds never expire on their own (OD-3).

**Concurrency.** Check and write are one atomic step. A real backend locks the
item row; the mock queues mutations in order. A second concurrent decision on the
same units either finds less stock or fails the version check — never oversells.

## 7. Dispatch, receipt, discrepancy

Only the parts the request depends on; expected dates and overdue reporting stay
with the transfer work.

**Prepare dispatch** — sending-office inventory manager picks the dispatch date,
sees the reserved quantities, and creates a dispatch note. The request becomes
Ready for Dispatch. Cancelling the preparation returns the request to
Approved/Partially Approved with the reservation untouched.

**Confirm dispatch** — ships every reserved unit. The note becomes Dispatched
with date and actor; the request becomes Dispatched; stock moves from reserved to
dispatched at the sender. To ship fewer units, the approver amends the approval
down first, so the record explains the shortfall. The receiving office is
notified.

**Confirm receipt** — receiving office only: per line `receivedQuantity` from 0 to
dispatched and `damagedQuantity` from 0 to received, with a note when either is
short. Stock effect at the receiver: `available += received − damaged`,
`damaged += damaged`, only where that office tracks stock.

- Nothing missing, nothing damaged → Received, then Completed in the same action.
- Received < dispatched (shortage) → Partially Received, discrepancy open.
- Received = dispatched but damaged > 0 → Received, discrepancy open.
- Receipt above dispatched is refused (`receipt_exceeds_dispatch`) with no partial
  write.

**Resolve discrepancy** — the receiving inventory manager accepts the shortage or
posts a stock adjustment with a reason (BR-09); the request becomes Completed.

**Branch tracking.** A zone always tracks. A branch posts balances only when
`branchStockTracking` (Q-01) is on; with it off, the receipt is recorded on the
transfer and in the request timeline, and no branch balance, low-stock list, or
branch ledger entry appears.

## 8. Cancellation

- **Before approval** (Draft, Submitted, Under Review): the requester office
  cancels with a mandatory reason. Stock is untouched.
- **After approval, before dispatch** (Approved, Partially Approved, Awaiting
  Stock, Ready for Dispatch): the requester may cancel with a reason, and the
  fulfilling office may cancel a request it cannot serve, also with a reason
  (OD-2). Both release every reservation and notify the other office.
- **After dispatch**: refused (`invalid_status`); the request must be received.
  There is nothing left to cancel because dispatch ships every reserved unit.
- **Drafts** are discarded, not cancelled; the discard is logged but consumes no
  reference.
- Cancelled is final. The reference is never reused.

## 9. Replenishment requests (Zone → Admin)

Same entity, statuses, rules, and permissions as above; only these differ:

- Raised by a Zone Inventory Manager from the zone stock screen, or from a
  partially approved branch request with the shortfall prefilled.
- Decided, reserved, and dispatched by Admin against central stock.
- On receipt the zone's available stock rises; the zone then decides whether to
  reserve stock for a waiting branch request. Nothing is reserved or fulfilled
  automatically on arrival (OD-7).
- A replenishment request is a request for stock, not a purchase order. Central
  stock exists because someone recorded a purchase (Q-04 default).
- Cancelling a replenishment request never changes the branch request linked to
  it.

## 10. Timeline, audit, notifications

Every state-changing action writes one immutable event: request id, action,
actor, office, timestamp (UTC ISO), from and to status, per-line before/after
quantities, and the reason when one is required. The timeline is those events in
time order.

Events: `created`, `edited`, `discarded`, `submitted`, `review_started`,
`decided`, `amended`, `reservation_changed`, `dispatch_prepared`,
`dispatch_preparation_cancelled`, `dispatch_confirmed`, `receipt_confirmed`,
`discrepancy_recorded`, `discrepancy_resolved`, `cancelled`, `completed`.

This covers the BRD §7.2 list: who created, reviewed, approved, changed a
quantity, dispatched, and received; when; previous and updated values; and the
reason for every rejection, cancellation, or adjustment. Events are append-only
(BR-10) and visible to the two offices involved, Admin, and auditors — never to a
sibling branch.

Notifications (in-app only in this slice, FR-27/FR-28): submitted → fulfilling
office; decided, amended, cancelled → requester; dispatched → receiving office;
received and discrepancy → sending office; low stock → the office that owns the
balance (dashboards already show it).

## 11. Data contracts

```ts
type RequestKind = "branch" | "replenishment";

type RequestStatus =
  | "Draft" | "Submitted" | "Under Review" | "Approved" | "Partially Approved"
  | "Rejected" | "Awaiting Stock" | "Ready for Dispatch" | "Dispatched"
  | "Partially Received" | "Received" | "Completed" | "Cancelled";

interface RequestLine {
  id: string;
  itemId: string;
  requestedQuantity: number;   // ≥ 1
  approvedQuantity: number;    // 0 until decided, ≤ requested
  reservedQuantity: number;    // ≤ approved
  dispatchedQuantity: number;  // ≤ reserved
  receivedQuantity: number;    // ≤ dispatched, includes damaged
  damagedQuantity: number;     // ≤ received
  decisionReason: string | null; // required when approved < requested
}

interface RequestEvent {
  id: string;
  action: string;
  actorId: string;
  officeId: string;
  at: string;                  // ISO
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus | null;
  reason: string | null;
  changes: Array<{ lineId: string; field: string; from: number; to: number }>;
}

interface StockRequest {
  id: string;
  reference: string;            // ST-REQ-YYYY-NNNNN, assigned at submit
  kind: RequestKind;
  status: RequestStatus;        // derived (§4.2), never assigned
  fromOfficeId: string;
  toOfficeId: string;
  createdBy: string;
  createdAt: string;
  submittedAt: string | null;
  reviewStartedAt: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
  dispatchPreparedAt: string | null;
  dispatchedAt: string | null;
  receivedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  justification: string;
  linkedRequestId: string | null;
  openDiscrepancyCount: number;
  lines: RequestLine[];
  events: RequestEvent[];
  version: number;              // optimistic concurrency
}
```

Commands, each returning `{ ok: true; data } | { ok: false; code: CommandError }`:

```ts
type CommandError =
  | "forbidden_role" | "self_approval" | "not_found"
  | "invalid_status" | "quantity_out_of_range" | "reason_required"
  | "approval_exceeds_request" | "receipt_exceeds_dispatch"
  | "insufficient_stock" | "stale_version";

type Command =
  | { type: "createDraft"; kind; lines; justification }
  | { type: "updateDraft"; lines; justification }
  | { type: "discardDraft" }
  | { type: "submit" }
  | { type: "startReview" }
  | { type: "decide"; lines: Array<{ lineId; approvedQuantity; reason? }>; comment? }
  | { type: "amend"; lines: Array<{ lineId; approvedQuantity; reason }> }
  | { type: "reserveAvailable" }
  | { type: "prepareDispatch"; dispatchDate }
  | { type: "cancelPreparation" }
  | { type: "confirmDispatch" }
  | { type: "confirmReceipt"; lines: Array<{ lineId; receivedQuantity; damagedQuantity; note? }> }
  | { type: "resolveDiscrepancy"; lineId; resolution; reason }
  | { type: "cancel"; reason };
```

`reference` is unique per year and never reused; the series is shared by both
kinds, and `kind` is shown as a label. The repository interface, storage, and
fixtures are the implementer's call; the entity, the derivation, and the error
codes are binding.

## 12. Edge cases

| Case | Behaviour |
|---|---|
| Inactive item | Cannot be added to a new draft; an existing line stays approvable and shippable, flagged inactive |
| Duplicate item lines | Merged into one line when a draft is saved; quantities summed |
| Quantity not an integer ≥ 1 | Refused (`quantity_out_of_range`) |
| Per-request maximum (Q-03) | Enforced only when allocation policy is answered; hidden while unset |
| Every line reduced to 0 on decision | Rejected; reason required |
| Decision on cancelled, dispatched, or completed | `invalid_status` |
| Two approvers act on the same version | Second gets `stale_version`; nothing is half-applied |
| Cross-office ID in a URL | Not-found |
| Item deactivated between submit and approval | Still approvable; the line is labelled inactive |
| Zone has zero stock | Approve with exception → Awaiting Stock, or reduce/reject |
| Two requests compete for the last units | First decision wins; the second reserves less and becomes Awaiting Stock, or is amended down |
| Replenishment arrives while a linked branch request awaits stock | No automatic reservation; the zone presses *Reserve available* |
| Receipt above dispatched | Refused; no partial write |
| Damage and shortage on the same line | One discrepancy per line; status Partially Received |
| Discrepancy resolved | Reason required; request becomes Completed |
| Branch tracking off | Receipt recorded on the transfer and timeline only |
| Draft discarded | No reference consumed; event logged |
| `managerApprovalRequired` on | Not built; the decision flow above assumes the off default |

## 13. Open questions this spec touches

Defaults come from `docs/product/open-questions.md` and are never hard-coded
contrary to them.

| ID | Toggle | Effect in this workflow | Default used here |
|---|---|---|---|
| Q-01 | `branchStockTracking` | Branch receipt posts a balance, low stock, and ledger only when on | Off: receipt recorded, no branch balance |
| Q-02 | `managerApprovalRequired` | On would add a countersignature before a decision takes effect | Off: inventory managers decide |
| Q-03 | allocation quota | On would show remaining quota in the form and cap quantities | Per-request; quota UI hidden |
| Q-04 | `procurementModule` | On would let an approved replenishment become a purchase order | Off: stock is recorded, not bought |
| Q-05 | `employeeConsumption` | On would add an issue-to-person step after receipt | Off: item-level only |
| Q-06 | `emergencyRequests` | On would add urgency and an expedited approval rule | Off: no urgency field |
| Q-07 | `stockCounts` | On would add count sessions feeding discrepancy resolution | Off: discrepancies only at receipt |
| Q-08 | `packConversions` | On would allow box/pack quantities and conversions | Off: whole units of the item's UoM |

## 14. Acceptance criteria

- [ ] A branch can draft, save, submit, and discard a request; a submitted
      request gets a unique `ST-REQ-YYYY-NNNNN` reference, a draft does not.
- [ ] A zone approver sees only branch requests incoming to their own zone, and
      cannot decide their own request.
- [ ] Full approval, partial approval with per-line reasons, and rejection with a
      reason each produce the documented status and timeline entries.
- [ ] Every one of the thirteen statuses is reachable in tests or is marked
      terminal, and each change is produced by the derivation in §4.2.
- [ ] Approval reserves stock atomically; reserved never exceeds available and
      the same unit is never held by two requests.
- [ ] Approving beyond stock without the exception right is refused; with it, the
      request reaches Awaiting Stock, and *Reserve available* clears it when stock
      arrives.
- [ ] Prepare dispatch then confirm dispatch moves the request through Ready for
      Dispatch to Dispatched, converting reserved to dispatched.
- [ ] Receipt below dispatch yields Partially Received; damaged units yield
      Received with an open discrepancy; resolving the discrepancy completes the
      request; receipt above dispatch is refused.
- [ ] Cancelling before dispatch from either side releases every reservation and
      notifies the other office; cancelling after dispatch is refused.
- [ ] A replenishment request runs the same lifecycle against Admin and links to
      the branch shortfall it was raised for, without changing it.
- [ ] Permissions follow the §3 matrix; out-of-office access returns not-found;
      auditors and the System Administrator cannot write.
- [ ] The timeline records actor, office, time, before/after values, and every
      mandatory reason; events are append-only.
- [ ] With `branchStockTracking` off, no branch balance or branch ledger entry is
      created by a receipt; with it on, they are.
- [ ] Demo write actions survive a reload and **Reset demo data** restores the
      fixtures; the demo selector is labelled as not access control.
- [ ] `npm run verify` passes with its output in the PR; new behaviour has tests
      that failed first.

## 15. Decisions taken in this spec

Reversible calls, made to keep the workflow unambiguous. Each is cheap to change
before implementation.

1. **One entity, two kinds.** Replenishment is not a separate model; it shares
   statuses, rules, and permissions, differing only in offices and approver.
2. **Status is derived** from recorded quantities and timestamps. Screens never
   write a status, so the UI cannot disagree with the ledger.
3. **Reservation happens inside the decision**, greedily, per line. Approving
   more than stock is an explicit exception, not the default.
4. **Dispatch ships every reserved unit.** To ship less, the approval is amended
   down first, so the audit trail explains the shortfall.
5. **One dispatch per request** in v1 (OD-8).
6. **Received vs Completed.** Received means quantities are confirmed; Completed
   means no discrepancy is open and balances are posted. Without a discrepancy,
   both happen in one action.
7. **Reference format** `ST-REQ-YYYY-NNNNN`, one series for both kinds, assigned
   at submission, never reused; drafts have an internal id only.
8. **Cancellation always needs a reason**, per BRD §7.2, even before approval.
9. **Not-found for out-of-scope records**, so IDs cannot be probed.
10. **The branch shortfall link is informational.** Receiving replenishment never
    silently changes a branch request; the zone decides.
11. **Drafts are discarded, not cancelled**, and consume no reference.

## 16. Decisions needing human approval

None of these is settled by the BRD. Each changes what gets built, so the spec
takes the recommended default and asks for a yes before tickets are cut.

| ID | Question | Recommended default | Cost if reversed |
|---|---|---|---|
| OD-1 | May an approver approve beyond available stock (the FR-12 exception), or is approval capped at stock? | Allow with the exception right and a reason; the excess sits in Awaiting Stock | If capped, Awaiting Stock is unreachable and BRD FR-12's exception path is dropped |
| OD-2 | May the requester cancel after approval, before dispatch? | Yes, with a reason; the fulfilling office may also cancel what it cannot serve | If no, only the fulfilling office can cancel, and the requester must ask them to |
| OD-3 | Do reservations expire? | No automatic expiry; only amendment, cancellation, dispatch, or a manual release frees stock | An expiry window needs a clock, a job, and a release reason |
| OD-4 | After dispatch, may the same request approve the unapproved remainder (BRD §4.3's "fulfil the outstanding request")? | No; the shortfall becomes a new linked request, and split fulfilment waits for OD-8 | Additive approval adds re-decision states and a second dispatch path |
| OD-5 | Is a justification mandatory on every request? | Yes, one short field, always | If optional, the form loses a required validation and the timeline can lack the reason |
| OD-6 | Is self-approval banned? | Yes, always, even for a user holding both roles | Allowing it removes a control and an error code, and weakens the audit story |
| OD-7 | Does stock arriving auto-reserve for waiting requests? | No; the fulfilling office presses *Reserve available*, so the action is logged and visible | Auto-reserve needs a queue order and a fair-share rule, and is harder to explain |
| OD-8 | Is more than one dispatch per request needed in v1? | No; one dispatch, ships all reserved units | Split shipment needs per-batch receipt, partial dispatch status, and a batch model |

If OD-4 or OD-8 is answered "yes", §4.2, §7 and the status list need a revision
before implementation.

## 17. Proposed implementation tickets

Cut only after this spec is approved. Each becomes its own issue with a linked
spec section and its own branch; none changes an existing dashboard contract.

| Order | Ticket | Scope | Spec |
|---|---|---|---|
| 1 | `feat: request domain model and status derivation` | Entity, line and event types, `deriveStatus`, invariants, mock store, fixtures, unit tests | §4, §11 |
| 2 | `chore: demo actor, permissions, and office scoping` | Capability matrix, scope checks, self-approval, not-found, demo label | §3 |
| 3 | `feat: branch request draft and submission` | Catalog picker, quantities, justification, save, submit, discard, validation | §5, §12 |
| 4 | `feat: zone approval queue and decision` | Queue, detail with stock-at-hand, approve, partial, reject, reasons, over-approval exception | §5 |
| 5 | `feat: stock reservation, release, and Awaiting Stock` | Reserve at decision, reserve-available, amendment releases, ledger entries, invariants | §6 |
| 6 | `feat: dispatch preparation and confirmation` | Two-step dispatch, reserved→dispatched, notifications stub | §7 |
| 7 | `feat: receipt confirmation and discrepancy resolution` | Receiver flow, damage and shortage, completion, branch tracking toggle | §7 |
| 8 | `feat: cancellation before dispatch` | Requester and fulfilling-office paths, releases, reasons | §8 |
| 9 | `feat: zone replenishment request and admin approval` | Reuse of the workflow, shortfall prefill, link, Admin queue | §9 |
| 10 | `feat: request timeline and audit events` | Event store, timeline UI, reason rendering, visibility rules | §10 |
| 11 | `chore: in-app notifications for request events` | Event → notice list for the six documented transitions | §10 |

Dependency order: 1 → 2 → 3 → 4 → 5 → 6 → 7; 8 after 4; 9 after 5; 10 after 3;
11 after 10. Tickets 2 and 10 are the ones most likely to merge with existing
shell work.

Deferred until a Q is answered: quota enforcement (Q-03), manager countersignature
(Q-02), procurement (Q-04), employee issue (Q-05), emergency lane (Q-06), counts
(Q-07), pack conversions (Q-08).

## 18. Compatibility

- `admin-dashboard.md` §9 `RequestStatus` (five values) is a strict subset of the
  thirteen here; widening it is additive. Its definitions — pending = Submitted
  or Under Review, approved = Approved or Partially Approved — still hold.
- `office-dashboards.md` excludes Draft, Awaiting Stock, Ready for Dispatch,
  Received, Completed, Rejected, and Cancelled from the request cards and already
  carries `fromOfficeId`/`toOfficeId` and the full BRD status. No contradiction.
- Admin card calculations, URLs, and existing fixtures are unchanged. New write
  routes are additions; dashboard drill links keep working.
