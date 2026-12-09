# Zone and Branch Dashboards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete synthetic-data Zone and Branch dashboards with a labelled demo selector.

**Architecture:** Preserve Admin's repository and route. Add an office-scoped
repository/page, sharing card presentation, date controls, table styling and
transactions rendering. Resolve office identity at the URL and repository
boundaries; carry it through every list drill and return link.

**Tech Stack:** Existing React 19, TypeScript, Vite, Vitest, plain CSS; no dependencies.

**Spec:** `docs/specs/office-dashboards.md`

## Global Constraints

- Synthetic fixtures only; no authentication or write workflows.
- Branch stock defaults off; `stock=on` enables the demo.
- Admin definitions and default URLs remain unchanged.
- Local Custom dates; date scopes recent panels only.
- Cards: 1/2/4 columns at <768 / 768–1279 / >=1280.
- One ticket/branch/PR per delivery; `npm run verify` is the accepted gate.

## Review Focus

- Invalid/mismatched office IDs resolve identically in controls, data and drills (Task 1).
- Sibling/cross-zone records must never enter counts, panels or links (Tasks 1, 2).
- Undated, exactly-due and received deliveries are not overdue (Task 1).
- Late old-office results cannot replace current-office data (Task 2).
- Stock-off deep links and list returns must not expose branch balances (Task 2).

## Files and responsibilities

- `src/domain/officeDashboard.ts`: office-specific typed contracts.
- `src/data/offices.ts`: synthetic hierarchy and context validation.
- `src/data/officeFixture.ts`: fixed-time synthetic records.
- `src/data/officeRepository.ts`: office ownership, counts, ordering and caps.
- `src/app/officeView.ts`: context/date parsing and contextual URLs.
- `src/components/DemoNavigation.tsx`: explicit demo role/office selector.
- `src/components/OfficePanels.tsx`: scoped attention, requests and deliveries.
- `src/routes/OfficeDashboardPage.tsx`: async states, filtering and composition.
- Existing IndicatorCard/Grid, FilterBar, TransactionsPanel: optional presentation,
  skeleton count, hide-zone and link hooks, keeping defaults unchanged.
- `src/App.tsx`, `src/routes/ListPage.tsx`: routing and office-aware placeholders.
- `src/styles/app.css`: minimal navigation and scoped-table responsive rules.

### Task 1: Scoped repository and URL context

**Interfaces:** `OfficeContext { role: "zone" | "branch"; officeId: string;
branchStockTracking: boolean }`; `OfficeQuery` adds `from`, `to`, `rangeDays`.
`OfficeDashboardRepository.getSnapshot(query: OfficeQuery): Promise<OfficeSnapshot>`.
`resolveOfficeContext(role, officeId, stock?)` validates office/role.
`officeHref(route, context, filters, extra?)` carries role, office and dates.

- [ ] Write failing tests in `src/data/officeRepository.test.ts` and
  `src/app/officeView.test.ts` for own-office counts, cross-zone/sibling exclusion,
  incoming/outgoing distinction, all request status buckets, strict overdue
  boundaries, branch-stock toggle, deterministic sorting/caps/date boundaries,
  empty/partial/stale/current clock, invalid contexts and URL round trips.
- [ ] Run `npx vitest run src/data/officeRepository.test.ts src/app/officeView.test.ts`;
  confirm failures from missing implementation.
- [ ] Implement contracts, offices, fixtures, repository and URL helpers above.
  Inject fixture/time/failing-indicator options for deterministic tests.
- [ ] Re-run targeted tests; run `npm run verify`; commit with implementation ticket.

### Task 2: Dashboard screens and navigation

**Interfaces:** `OfficeDashboardPage({ role, repository?, now? })`;
`DemoNavigation()` reads location and navigates through existing history router.
`OfficePanels({ snapshot, context, filters, loading })` presents office data only.
`AppProps` adds optional `officeRepository` for integration tests.

- [ ] Write failing `src/routes/OfficeDashboardPage.test.tsx`: Zone/Branch routing,
  role/office selection, date and stock URL state, counts and scoped links, list
  return, history restoration, no default branch stock surfaces, loading vs empty,
  errors/retry/partial, stale/focus refresh, late-response and failed-office races.
- [ ] Run targeted tests; confirm failure before implementation.
- [ ] Implement page, panels and navigation. Add optional presentation props to
  existing cards and link hooks to TransactionsPanel; default Admin behavior stays.
  Hide Zone control on office pages. Scoped list placeholders show office context
  and preserve its return URL. No fake approve/receive buttons.
- [ ] Run all tests and `npm run verify`; fix genuine regressions, not assertions.
- [ ] Browser-check role/office/date/stock navigation and representative viewport
  widths, overflow, visible headers/cells, and keyboard focus; record limitations.
- [ ] Write `docs/status/opencode/2026-12-09-<ticket>.md`; commit/push, open PR,
  include verbatim verify output, comment issue and merge only on green checks.

## Execution

User authorized the recommendation and proceeding without further questions.
Execute inline, then review the whole diff against the spec. No worktree
(project process §7.6 mandates one serial working tree).
