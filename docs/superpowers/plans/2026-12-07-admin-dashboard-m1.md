# Admin Dashboard (M1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the Admin dashboard described by `docs/specs/admin-dashboard.md`: one screen with seven indicator cards, a recent-transactions panel, a needs-attention rail, URL-backed zone and date filters, and working list routes.

**Architecture:** A hand-rolled URL router (`history.pushState` + `useSyncExternalStore`) keeps filters in the address bar because React Router would be a new dependency for four routes. One repository call per filter change feeds the whole screen, so every element agrees with the others. Filter parsing and query building live in a pure module with its own tests; components only render what the repository returns.

**Tech Stack:** React 19, TypeScript, Vite 8, Vitest 5 + Testing Library, plain CSS with custom properties.

**Spec:** `docs/specs/admin-dashboard.md`

## Global Constraints

- No new runtime dependencies. React and React DOM only.
- Synthetic data only; never real office or personnel data.
- TypeScript `strict`; no `any` without a written reason in the PR.
- Every task ends with `npm run verify` passing (lint, typecheck, test, guard, build) and the real output pasted in its PR.
- One ticket, one branch `<type>/<issue>-<slug>`, one PR, `Closes #<issue>`.
- Protected paths (`package.json`, `tsconfig*.json`, `vite.config.*`, `.github/**`, `scripts/**`, `src/styles/tokens.*`, `AGENTS.md`, `CONTRIBUTING.md`, `docs/product/**`) fail `guard` without `human-approved`. This plan touches none of them.
- Test ids: query by role and accessible name; no `data-testid` unless a role cannot express it.
- Copy strings come from the spec's §4 table verbatim.
- `branchStockTracking` is off: no branch-level stock anywhere.

## Review Focus

- **Shared or stale URL** — `?zone=mars`, `?range=custom` with no dates, `?from` later than `?to`. A person opening the link should get the default view, not a blank screen or a thrown error.
- **Half-edited custom range** — typing the second date before the first, or a `from` after `to`. The view must not write a URL that its own parser rejects.
- **One failing source** — a repository that rejects one indicator. That card should error, retry, and leave the other six usable.
- **Zero results** — `zone=unassigned` or an empty catalog. Each element shows its own spec sentence, never a bare `0` or an empty bordered box.
- **Refresh race** — pressing Refresh twice quickly. The newer response must win; an older, slower response must never overwrite it.

## Starting Point

`#22` is merged: `src/domain/dashboard.ts`, `src/data/dashboardRepository.ts`, `src/data/dashboardFixture.ts`, `src/data/time.ts`, and 13 repository tests. The fixture is the oracle for every value in this plan.

A local stash (`wip(#4): dashboard shell, parked for planning`) holds an earlier sketch of Tasks 1–2. Treat it as a sketch, not a reference: implement from this plan, then drop the stash.

Indicators from the default query (`now = 2026-12-07T12:00:00.000Z`, `zone = all`, 7 days), in spec order: `totalItems 8`, `availableStock 98`, `lowStock 6`, `pendingRequests 7`, `approvedRequests 2`, `dispatchedRequests 2`, `outstandingDeliveries 1`.

---

### Task 1: URL state, filters, and the zone catalog (#4a)

**Files:**
- Create: `src/app/location.ts`
- Create: `src/app/Link.tsx`
- Create: `src/app/dashboardFilters.ts`
- Create: `src/data/zones.ts`
- Test: `src/app/dashboardFilters.test.ts`
- Test: `src/data/zones.test.ts`

**Interfaces:**
- Consumes: `ZoneFilter`, `DashboardQuery` from `src/domain/dashboard.ts`; `DAY_MS` from `src/data/time.ts`.
- Produces:
  - `useLocation(): { pathname: string; search: string }`
  - `navigate(to: string, options?: { replace?: boolean }): void`
  - `resetLocation(to?: string): void`
  - `type DashboardRoute = "/inventory" | "/requests" | "/transfers" | "/ledger"`
  - `Link({ to, children, onClick?, ...anchorProps })`
  - `type RangePreset = "7" | "30" | "90" | "custom"`
  - `interface DashboardFilters { zone: ZoneFilter; range: RangePreset; from: string; to: string }`
  - `DEFAULT_FILTERS`, `RANGE_OPTIONS`
  - `parseFilters(search: string): DashboardFilters`
  - `filtersToSearch(filters: DashboardFilters): string`
  - `filtersToQuery(filters: DashboardFilters, now?: Date): DashboardQuery`
  - `completeCustomRange(filters: DashboardFilters, now: Date): DashboardFilters`
  - `isDefaultFilters(filters: DashboardFilters): boolean`
  - `isoDate(date: Date): string`
  - `ZONES: { id: string; name: string }[]`, `zoneName(zoneId: string | null): string`, `zoneLabel(zone: string): string`

- [ ] **Step 1: Write the failing filter tests**

`src/app/dashboardFilters.test.ts`:

```ts
import { describe, expect, test } from "vitest";
import {
  completeCustomRange,
  DEFAULT_FILTERS,
  filtersToQuery,
  filtersToSearch,
  parseFilters,
} from "./dashboardFilters";
import { DAY_MS } from "../data/time";

const NOW = new Date("2026-12-07T12:00:00.000Z");

test("an empty search gives the default view", () => {
  expect(parseFilters("")).toEqual(DEFAULT_FILTERS);
});

test("unknown or broken values fall back instead of throwing", () => {
  expect(parseFilters("?zone=mars&range=42")).toEqual(DEFAULT_FILTERS);
  expect(parseFilters("?range=custom")).toEqual(DEFAULT_FILTERS);
  expect(parseFilters("?range=custom&from=2026-12-07&to=2026-11-01")).toEqual(DEFAULT_FILTERS);
});

test("round-trips a custom range through the URL", () => {
  const filters = { zone: "zone-north", range: "custom", from: "2026-11-01", to: "2026-11-30" } as const;
  expect(parseFilters(filtersToSearch(filters))).toEqual(filters);
});

test("a preset is a rolling window ending now", () => {
  const query = filtersToQuery({ ...DEFAULT_FILTERS, range: "30" }, NOW);
  expect(query.rangeDays).toBe(30);
  expect(query.to).toBe(NOW.toISOString());
  expect(Date.parse(query.to) - Date.parse(query.from)).toBe(30 * DAY_MS);
});

test("a custom range is whole UTC days", () => {
  const query = filtersToQuery(
    { zone: "all", range: "custom", from: "2026-11-01", to: "2026-11-30" },
    NOW,
  );
  expect(query.rangeDays).toBe(30);
  expect(query.from).toBe("2026-11-01T00:00:00.000Z");
  expect(query.to).toBe("2026-11-30T23:59:59.999Z");
});

test("an empty custom range is filled with the last seven days", () => {
  expect(completeCustomRange({ ...DEFAULT_FILTERS, range: "custom" }, NOW)).toEqual({
    zone: "all",
    range: "custom",
    from: "2026-12-01",
    to: "2026-12-07",
  });
});
```

`src/data/zones.test.ts` — proves the catalog and the fixture cannot drift:

```ts
import { expect, test } from "vitest";
import { createDashboardFixture } from "./dashboardFixture";
import { ZONES, zoneLabel, zoneName } from "./zones";

test("every zone in the fixture exists in the catalog", () => {
  const fixture = createDashboardFixture(new Date("2026-12-07T12:00:00.000Z"));
  const ids = new Set(ZONES.map((zone) => zone.id));
  for (const request of fixture.requests) expect(ids).toContain(request.zoneId);
  for (const transfer of fixture.transfers) expect(ids).toContain(transfer.zoneId);
});

test("labels cover all, unassigned, and central", () => {
  expect(zoneLabel("all")).toBe("All zones");
  expect(zoneLabel("unassigned")).toBe("Unassigned");
  expect(zoneLabel("zone-north")).toBe("North Zone");
  expect(zoneName(null)).toBe("Central");
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/app/dashboardFilters.test.ts src/data/zones.test.ts`
Expected: FAIL — cannot resolve `./dashboardFilters` and `./zones`.

- [ ] **Step 3: Implement `src/data/zones.ts`**

`ZONES` holds `zone-north` (North Zone) and `zone-south` (South Zone). `zoneName(null)` returns `"Central"`; an unknown id returns the id itself. `zoneLabel` maps `"all"` and `"unassigned"` to their names.

- [ ] **Step 4: Implement `src/app/dashboardFilters.ts`**

Rules the tests pin:
- `parseFilters` tolerates anything: unknown zone → `all`, unknown range → `7`, a `custom` range whose dates are missing, malformed, or inverted → preset `7` with the zone kept.
- Dates are `YYYY-MM-DD`, parsed as UTC midnight.
- `filtersToSearch` always writes `zone` and `range`, and writes `from`/`to` only for `custom`, in that order.
- `filtersToQuery` for a preset returns `rangeDays = Number(range)`, `to = now`, `from = now - days·DAY_MS`. For a valid custom range it returns `from` at `T00:00:00.000Z`, `to` at `T23:59:59.999Z`, and `days` counted inclusively.
- `completeCustomRange` only fills `from`/`to` when the range is `custom` and either date is empty; it returns the same object otherwise.

- [ ] **Step 5: Implement `src/app/location.ts` and `src/app/Link.tsx`**

`location.ts` keeps one module-level store: `readHref()` returns `pathname + search`; `subscribe` listens for `popstate` and a private `app:navigate` event; `useLocation` reads it with `useSyncExternalStore` and splits at the first `?`, memoised on the href string. `navigate` writes history (`replace` defaults to false) and dispatches the event. `resetLocation` calls `replaceState` so tests start from a known URL.

`Link.tsx` renders `{children}` with a plain `<a href={to}>` and prevents default on an unmodified left click before calling `navigate(to)`. It must not intercept modified clicks.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run src/app/dashboardFilters.test.ts src/data/zones.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/app/location.ts src/app/Link.tsx src/app/dashboardFilters.ts src/app/dashboardFilters.test.ts src/data/zones.ts src/data/zones.test.ts
git commit -m "feat(filters): URL-backed dashboard filters and zone catalog

Refs #4"
```

---

### Task 2: Dashboard shell, list routes, and breakpoints (#4)

**Files:**
- Create: `src/app/listRoutes.ts`
- Create: `src/app/dashboardView.ts`
- Create: `src/components/FilterBar.tsx`
- Create: `src/components/IndicatorGrid.tsx`
- Create: `src/components/TransactionsPanel.tsx`
- Create: `src/components/AttentionRail.tsx`
- Create: `src/routes/DashboardPage.tsx`
- Create: `src/routes/ListPage.tsx`
- Create: `src/styles/app.css`
- Create: `src/vite-env.d.ts`
- Modify: `src/App.tsx`, `src/main.tsx`, `src/App.test.tsx`
- Test: `src/routes/DashboardPage.test.tsx`, `src/routes/routes.test.tsx`, `src/styles/app.test.ts`

**Interfaces:**
- Consumes: everything Task 1 produces; `DashboardRepository`, `DashboardSnapshot`, `IndicatorResult`, `TransactionRow`, `ItemRow`, `RequestRow` from `src/domain/dashboard.ts`; `createMockDashboardRepository` from `src/data/dashboardRepository.ts`.
- Produces:
  - `DashboardPage({ repository?: DashboardRepository; now?: () => Date })`
  - `ListPage({ route: DashboardRoute })`
  - `LIST_ROUTES: Record<DashboardRoute, { title: string; description: string }>`
  - `isListRoute(pathname: string): pathname is DashboardRoute`
  - `INDICATOR_LABELS: Record<IndicatorId, string>`
  - `indicatorHref(id: IndicatorId, filters): string`, `lowStockHref(filters)`, `pendingRequestHref(filters, reference)`, `ledgerHref(filters)`, `filteredRangeLabel(filters)`
  - CSS contract: `--cards-per-row: 1`, then `2` at `min-width: 768px`, then `4` at `min-width: 1280px`

- [ ] **Step 1: Write the failing shell tests**

`src/routes/DashboardPage.test.tsx` — render with `createMockDashboardRepository({ now: NOW })` and `now={() => NOW}`; call `resetLocation` in `beforeEach`:

1. shell renders `<h1>Admin dashboard</h1>`, the `Zone` select (`all`), the `Date range` select (`7`), and a `Refresh` button.
2. the seven cards render `8, 98, 6, 7, 2, 2, 1`; `Recent transactions` and `Needs attention` headings and a table exist.
3. changing `Zone` to `zone-north` sets `window.location.search` to `?zone=zone-north&range=7`; pending becomes `4`; available stock stays `98`; low stock stays `6`.
4. changing `Date range` to `30` sets `?zone=all&range=30` and the repository receives `rangeDays: 30` with `to - from = 30·DAY_MS` (spy on `getSnapshot`).
5. loading `?zone=zone-south&range=90` restores both selects and pending `3`.
6. loading `?range=custom&from=2026-12-06&to=2026-12-07` fills both date inputs and renders 9 table rows (header + 8).
7. picking `Custom` from the range select fills `from=2026-12-01&to=2026-12-07` instead of falling back.
8. `?zone=mars&range=999&from=nope` renders the default view and does not rewrite the URL.
9. `Refresh` calls the repository again and leaves the URL alone.
10. a repository that rejects renders `role="alert"` with "Could not load the dashboard." and a `Retry` button that re-requests.
11. a half-edited custom range writes nothing: set `from` to `2026-12-07`, leave `to` empty → `window.location.search` is unchanged; then set `to` to `2026-12-01` (inverted) → still unchanged. The inputs keep what was typed.
12. refresh race: the first request resolves *after* the second; the screen shows the second response's value, not the first.
13. returning to the tab (`window.dispatchEvent(new Event("focus"))`) re-reads the snapshot, per §7 "manual plus on-route-focus".

`src/routes/routes.test.tsx`:

- each of `/inventory`, `/requests`, `/transfers`, `/ledger` with `?zone=zone-north&range=30` renders its `<h1>`, "Nothing to show for this view yet.", "North Zone", and a link back to `/?zone=zone-north&range=30`.
- every anchor on the dashboard has a pathname in the four list routes; rendering each one never shows "Page not found".
- `/nope` renders "Page not found" and a link to `/`.

`src/styles/app.test.ts` — imported as raw text (`import css from "./app.css?raw"`) and asserts the three `--cards-per-row` values inside the right media queries, plus `.panel-slot-side { order: -1 }` before 768 px and `grid-template-columns: 2fr 1fr` at 1280 px.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/routes src/styles`
Expected: FAIL — modules missing.

- [ ] **Step 3: Implement the shell**

`DashboardPage` owns the only repository call. Keep the response keyed by `JSON.stringify(query) + "#" + attempt` so a stale response can never overwrite a newer one and "loading" is derived, not stored. On a filter change it navigates with `replace: true` after `completeCustomRange`, so the back button does not fill with filter steps. `Refresh` increments `attempt`, and a `focus` listener on `window` does the same.

`FilterBar` keeps a local draft of the date pair and only calls `onChange` when both dates are ordered; otherwise it keeps the draft in local state and writes nothing.

`IndicatorGrid` renders seven `<li><a>` with label and value; an `IndicatorError` renders `—`. It is the Task 3 seam. `TransactionsPanel` renders the spec's five columns and a `View ledger` link. `AttentionRail` renders both groups with one link per entry and a per-group fallback sentence.

`app.css` defines the layout at the three breakpoints from the spec: one card per row below 768 px, two from 768 px, four from 1280 px; the rail sits above the table below 768 px and beside it at 1280 px. Skeleton blocks reuse the final card height.

`ListPage` reads `zone`, `range`, `status`, and `q` from the URL and shows the shared empty state, so a card never dead-links.

`App` switches on `pathname` with `isListRoute`; unknown paths render "Page not found".

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/routes src/styles`
Expected: PASS.

- [ ] **Step 5: Run the full gate**

Run: `npm run verify`
Expected: `VERIFY OK`.

- [ ] **Step 6: Commit and open the PR**

```bash
git add src/app src/components src/routes src/styles src/App.tsx src/App.test.tsx src/main.tsx src/vite-env.d.ts
git commit -m "feat(dashboard): shell, URL filters, and minimal list routes

Refs #4"
```

PR body: `Closes #4`, plus the verify output.

---

### Task 3: Indicator cards and their five states (#5)

**Files:**
- Create: `src/components/IndicatorCard.tsx`
- Modify: `src/components/IndicatorGrid.tsx`
- Modify: `src/routes/DashboardPage.tsx` (pass `onRetry`, render the stale note)
- Test: `src/components/IndicatorCard.test.tsx`

**Interfaces:**
- Consumes: `IndicatorResult`, `IndicatorId`; `indicatorHref(id, filters)`; `INDICATOR_LABELS`.
- Produces:
  - `IndicatorCard({ id, result, filters }: { id: IndicatorId; result: IndicatorResult; filters: DashboardFilters })`

- [ ] **Step 1: Write the failing card tests**

For each state:
- **Value:** `lowStock` at `6` renders "Low stock" and "6" inside one link named `/low stock/i`; the accessible name reads as one string, e.g. "Low stock, 6 items".
- **Empty:** each id at value `0` renders the §4 sentence: totalItems "No items in catalog", availableStock "No stock recorded", lowStock "All items above reorder level", pendingRequests "No requests waiting", approvedRequests "Nothing approved awaiting dispatch", dispatchedRequests "No stock in transit", outstandingDeliveries "All deliveries received".
- **Error:** an `IndicatorError` renders "Could not load Low stock. Try again." with a `Retry` button that calls `onRetry`, and no number.
- **Partial:** two cards rendered, one error, one value — the value card still shows its number.
- **Status:** `warning` and `critical` add the text "Needs attention" / "Urgent" next to an icon, never colour alone; `ok` adds nothing.
- **Stale:** the shell, not the card, renders "Updated <time>" next to Refresh when `generatedAt` is older than 15 minutes (assert in `DashboardPage.test.tsx` with `staleMinutes: 20`).

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/IndicatorCard.test.tsx`
Expected: FAIL — component missing.

- [ ] **Step 3: Implement `IndicatorCard`**

One `<a>` per card whose accessible name is `${label}, ${value} ${unit}` or the empty/error sentence. The card renders label, value (or sentence), and a status line carrying text plus an icon. `role="status"` is not used here; the shell owns the live region.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/IndicatorCard.test.tsx src/routes`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/IndicatorCard.tsx src/components/IndicatorCard.test.tsx src/components/IndicatorGrid.tsx src/routes/DashboardPage.tsx src/routes/DashboardPage.test.tsx
git commit -m "feat(cards): indicator cards with empty, error, partial, and stale states

Refs #5"
```

---

### Task 4: Recent transactions panel (#7)

**Files:**
- Modify: `src/components/TransactionsPanel.tsx`, `src/styles/app.css`
- Test: `src/components/TransactionsPanel.test.tsx`

**Interfaces:**
- Consumes: `TransactionRow[]`, `ledgerHref(filters)`.
- Produces: `TransactionsPanel({ rows, filters })` with the same signature Task 2 defined.

- [ ] **Step 1: Write the failing panel tests**

- 12 fixture rows passed in → exactly 10 render, newest first (assert the id order `tx-01`…`tx-10`).
- Columns read `Date`, `Item`, `Zone`, `Quantity`, `Direction`; a central row shows `Central`.
- Zero rows → "No movements yet." and a link to `/ledger?zone=…&range=…`.
- Each row's item cell is a link to `/ledger?...&item=<itemId>`, so every row is keyboard reachable through a real control.
- The table carries a `2fr`-style class assertion for the mobile rule; `app.test.ts` gains `.panel table` two-column collapse below 768 px.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/TransactionsPanel.test.tsx`
Expected: FAIL on the empty state, the row link, and the 12→10 cap.

- [ ] **Step 3: Implement**

Cap to 10 after sorting (the repository already caps, but the panel must not trust its input), render the item as a link, and add the mobile rule that hides the zone and direction columns below 768 px, keeping item and quantity/status.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/TransactionsPanel.test.tsx src/styles`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/TransactionsPanel.tsx src/components/TransactionsPanel.test.tsx src/styles/app.css src/styles/app.test.ts
git commit -m "feat(transactions): recent movements panel with links and mobile layout

Refs #7"
```

---

### Task 5: Needs attention rail (#8)

**Files:**
- Modify: `src/components/AttentionRail.tsx`, `src/styles/app.css`
- Test: `src/components/AttentionRail.test.tsx`

**Interfaces:**
- Consumes: `ItemRow[]`, `RequestRow[]`, `lowStockHref(filters)`, `pendingRequestHref(filters, reference)`.
- Produces: `AttentionRail({ lowStock, pending, filters })` unchanged.

- [ ] **Step 1: Write the failing rail tests**

Use the real repository as the oracle rather than hand-written expectations:
- default query → low-stock names `["Stapler","A4 Paper","Whiteboard Markers","Glue Stick","Binder Clips"]`, pending references `["REQ-1001","REQ-1007","REQ-1010","REQ-1002","REQ-1008"]`.
- eight items passed in → five render.
- empty low stock → "All items above reorder level."; empty pending → "No requests waiting." — asserted as two separate sentences.
- every entry is a link whose `href` starts with `/inventory?status=low` or `/requests?status=pending`.
- mobile order: `app.css` puts `.panel-slot-side` before `.panel-slot-main` below 768 px (already asserted in Task 2; this task keeps it true after the rail markup changes).

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/AttentionRail.test.tsx`
Expected: FAIL on the eight-item cap and the per-group empty sentences.

- [ ] **Step 3: Implement**

Cap each group at five inside the component, keep the repository's order, and give each group its own empty sentence and action.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/AttentionRail.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/AttentionRail.tsx src/components/AttentionRail.test.tsx
git commit -m "feat(attention): rail caps, per-group empty states, and links

Refs #8"
```

---

### Task 6: Accessibility pass (#9)

**Files:**
- Modify: `src/routes/DashboardPage.tsx`, `src/components/IndicatorCard.tsx`, `src/components/TransactionsPanel.tsx`, `src/components/AttentionRail.tsx`, `src/styles/app.css`
- Test: `src/routes/accessibility.test.tsx`

**Interfaces:**
- Consumes: the whole screen.
- Produces: a polite live region owned by `DashboardPage` that announces "Dashboard refreshed" and the failure message.

- [ ] **Step 1: Write the failing accessibility tests**

- every card is reachable by tab order: `getAllByRole("link")` includes all seven card names, and each card's accessible name includes its filter (e.g. "Low stock, 6 items, North Zone").
- a polite region (`role="status"`, `aria-live="polite"`) announces "Dashboard refreshed" after `Refresh`, and carries the error text after a failure.
- no card's state is conveyed only by a class: each warning/critical card has the words "Needs attention" or "Urgent".
- `app.test.ts` asserts `:focus-visible` has a 3px outline and that no rule sets `outline: none` without a replacement.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/routes/accessibility.test.tsx`
Expected: FAIL — no live region, names lack the filter.

- [ ] **Step 3: Implement**

Add the live region, extend each accessible name with the active zone label, and confirm focus styles.

- [ ] **Step 4: Run the full gate and a manual pass**

Run: `npm run verify`
Expected: `VERIFY OK`.

Then in the browser at 1440, 1024, and 390 px: tab through the screen, confirm a visible focus ring, and run VoiceOver on the card list. Record the result in the PR under "Manual checks".

- [ ] **Step 5: Commit**

```bash
git add src/routes src/components src/styles
git commit -m "feat(a11y): names include filters, refresh announcements, focus styles

Refs #9"
```

---

## Order and Merge Rule

Task 1 → 2 → 3 → 4 → 5 → 6, one branch and one PR each, closing `#4`, `#4`, `#5`, `#7`, `#8`, `#9`. Do not start a task until the previous PR is merged and `main` is pulled; the next task consumes the previous task's exported names.

Each PR: `npm run verify` output, a note on what was not verified, and the decisions taken. Merge routine green PRs without waiting; stop and ask only if a task would change this plan or a spec contract.

## Out of Scope

Full list-screen behaviour, Zone and Branch dashboards (#13), charts, exports, notifications, forecasting, branch-level stock, dark theme tokens, and any new dependency.
