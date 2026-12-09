# Spec: Zone and Branch dashboards

**Issue:** #13 · **Milestone:** M1 Core inventory  
**BRD:** §3–6 (FR-01, FR-03, FR-04, FR-05)  
**Scope approved:** Fardeen requested both dashboards and accepted the recommended
demo selector on 2026-12-09, authorizing specification and implementation.

## Intent and boundaries

Zone managers need their own stock health, incoming branch demand, replenishment
requests to Admin, and incoming deliveries. Branch requesters/receivers need
their own request history and deliveries, not organization-wide totals.

Synthetic fixtures only. No authentication, authorization claims, persistence,
request creation, approvals, receiving mutations, charts, or full list screens.
The selector must say **Demo view** and **Synthetic data · not access control**.
Existing Admin definitions and URLs are unchanged.

## Approaches and decision

- **Chosen:** separate office repository and page, reusing card presentation,
  date controls, transactions table, CSS, and history router. This keeps central
  Admin calculations unchanged while allowing directional office records.
- Generalize the Admin repository into all roles: fewer entry points, but its
  zone filter is not office identity and its records lack request destinations.
- Add login and permission-aware API: correct for production, outside this demo.

The user chose the first approach's demo selector; the separate repository is
the implementer's choice to keep the existing Admin contract stable.

## Navigation, identity, and filters

- `/` remains Admin. `/zone?office=zone-north` and
  `/branch?office=branch-north-1` are new routes.
- Demo view select offers Admin, Zone, Branch. An Office select on the latter
  two offers real synthetic offices, never "all" or "unassigned".
- At least two zones and two branches per zone; branches have a fixed parent.
  Invalid or mismatched office IDs fall back to the first office for that role.
  The UI and repository must resolve the same office; invalid roles are rejected
  at the repository boundary.
- Demo view/office changes push history; date edits replace it. Back/forward and
  reload restore role, office, date range, and the branch-stock flag.
- Reuse `range`, `from`, `to` parsing and local-calendar Custom semantics.
  Date filters apply only to recent requests and transactions, not cards,
  attention, or incoming deliveries. Say this visibly.
- Q-01: `branchStockTracking` defaults off. A labelled Branch-only demo checkbox
  sets `stock=on` in the URL. Off means no branch balances, low-stock section, or
  ledger. On adds the three local stock cards, low-stock list, and transactions.
- Q-02 remains the inventory-officer default; no approval actions are implemented.
  Q-03–08 remain unchanged and do not add UI in this slice.
- A role-specific drill uses an existing list route and includes `role`, `office`,
  range, optional `stock=on`, and its status/reference/item/direction filters.
  List pages display the resolved office context and return to the same dashboard.
  They explicitly remain placeholders, not empty production records.

## Binding card definitions

Counts refer to all current records, not only the date window.

| Card ID | Zone meaning | Branch meaning |
|---|---|---|
| totalItems | Active items with a balance at this zone | Same for this branch, only with stock on |
| availableStock | Sum of this zone's available units | Same for this branch, only with stock on |
| lowStock | Local items with available <= reorder level | Same for this branch, only with stock on |
| pendingRequests | Incoming branch requests in Submitted or Under Review | Own outgoing requests in those statuses |
| approvedRequests | Incoming branch requests in Approved or Partially Approved | Own outgoing requests in those statuses |
| dispatchedRequests | Incoming branch requests in Dispatched or Partially Received | Own outgoing requests in those statuses |
| outstandingDeliveries | Incoming Admin transfers in Dispatched/Partially Received, unreceived and expected strictly before now | Same for incoming zone transfers |

Zone card labels explicitly say **Pending branch requests**, **Approved branch
requests**, **Dispatched branch requests**. Branch labels say **My pending
requests**, **My approved requests**, **My dispatched requests**. Delivery card
says **Overdue incoming deliveries**, not all deliveries. Accessible names
include the selected office and textual urgency. Keep Admin's zero/error copy
and units, with office-specific overdue empty copy.

Stock and requests must be selected by explicit owner/source/destination IDs,
never derived by renaming central totals. A Zone never includes another zone's
stock or branch requests; a Branch never includes a sibling's requests.
Completed, Received, Rejected, Cancelled, Awaiting Stock, Draft and
Ready for Dispatch records do not enter these three request buckets.

## Panels and ordering

Zone:
- Needs attention: up to five local low-stock items (Admin severity/shortfall/
  name ordering) and up to five pending incoming branch requests (oldest first,
  then reference). Also up to five overdue incoming deliveries (oldest due first,
  then reference).
- Recent branch requests: last ten incoming requests by submittedAt descending,
  then reference; selected date window; columns reference, branch, submitted, status.
- My replenishment requests: last ten requests from this zone to Admin, same
  date window and sort; never counted as incoming branch requests.
- Incoming deliveries: last ten unreceived incoming Dispatched/Partially Received
  transfers, expected date ascending, missing dates last, then reference.
  Undated transfers are in transit but never overdue. Received transfers excluded.
- Recent transactions: last ten ledger rows owned by this zone in the date window,
  date descending then ID; reuse the existing table with contextual drill links.

Branch:
- Needs attention: overdue incoming deliveries; local low stock only if stock on.
- My recent requests: last ten own outgoing requests, same date window/sort as Zone.
  Display full request statuses, including rejected/cancelled/partially received.
- Incoming deliveries: as Zone, but only to this branch.
- Recent transactions only if stock on.

Every row is reachable via a reference/item link. Table headings remain paired
with their cells on mobile: request reference+office+date / status, delivery
reference+source / expected date. Show explicit loading and empty copy per panel.

## States, layout, and accessibility

Reuse Admin's 1/2/4-card breakpoints (<768 / 768–1279 / >=1280), equal-height
skeletons, visible focus, text contrast, no color-only signals, single polite
announcement for errors and manual-refresh success, stale note after 15 minutes,
manual and window-focus refresh, no polling.

Attention precedes main panels in DOM, stacked on mobile and right on desktop.
Clear data on office/filter changes; a failed change cannot relabel old values.
Same-view refresh failures may keep that view's data. Cancel late results after
view changes/unmount. Per-card errors leave other cards usable.

## Contracts and acceptance

New typed `OfficeContext`, `OfficeQuery`, `OfficeSnapshot` and
`OfficeDashboardRepository.getSnapshot(query)` live separately from Admin types.
Requests carry `fromOfficeId`/`toOfficeId` and full BRD status.
Deliveries carry source/destination, expected/received timestamps and status.
Balances/transactions carry owner office IDs. Fixtures must include cross-zone,
sibling, overdue, undated, received, zero-stock, and excluded-status examples.

- [x] Both routes accessible from the labelled demo selector; Admin unchanged.
- [x] Resolved office identity scopes every card, panel and drill correctly.
- [x] All binding counts and date boundaries tested with fixed-time fixtures.
- [x] Branch stock off hides every stock surface; on shows only branch balances.
- [x] Late/pending/failed requests cannot show another office's data.
- [x] Empty, loading, partial error, retry, stale, focus-refresh states tested.
- [x] URL/back navigation and contextual placeholder return links tested.
- [x] Browser checks at 390, 768, 1024, 1440 and keyboard reachability recorded.
- [x] `npm run verify` passes with output in the PR; manual AT gaps disclosed.

Implementation evidence: PR #42, `docs/status/opencode/2026-12-09-37.md`.
