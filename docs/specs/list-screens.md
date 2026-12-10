# List screens: requests, transfers, ledger

Replaces the shared placeholder that ships with the dashboard shell
(`docs/specs/admin-dashboard.md` §3). The data already exists in
`RequestStore`; these screens read it, they do not add commands.

## Scope

- `/requests` — every request the current actor may see, newest activity first: reference, kind,
  route, status, submitted date, and a link into the request detail.
- `/transfers` — requests that have been dispatched, with sent/received progress per request and a
  link to the receipt screen. A transfer is a request, not a second entity.
- `/ledger` — append-only stock ledger rows for the actor's office, newest first: time, item, kind
  (reserve/release/dispatch/receipt/adjustment), quantity, request reference.

## Rules

- Visibility is `RequestStore.listVisibleRequests` / `isVisible`; a sibling branch sees nothing.
- Office and role come from the existing URL context (`role`, `office`), same as every screen.
- Empty states are explicit: no requests, no transfers, no ledger rows for this office.
- No filters, exports, or pagination in this slice. Status pills reuse `StatusPill`.
- `ListPage` and its placeholder copy are removed once these routes are real.

## Acceptance

- The three routes render real data from the store and never show "not implemented".
- A branch actor sees only their branch; Admin and auditors see everything.
- `npm run verify` passes.
