# Dashboard bug check — 2026-12-09

**Issue:** #34
**PR:** #35
**Branch:** `fix/34-dashboard-bug-check`
**Base:** `main` at `58cb9d9`
**Owner:** opencode
**Status:** all nine findings fixed on the branch; `npm run verify` green.

This is the crosscheck sheet. It exists so the next model can pick the work up
without re-deriving it.

## How to use this sheet

1. Read the status column in the findings table before touching a file.
2. Reproduce an "open" finding with its row's check before changing code.
3. Run `npm run verify` for any change. It runs lint, typecheck, test, guard,
   and build in that order. A green subset is not a green gate.
4. One task = one commit on this branch. Keep commit messages prefixed
   `fix(<area>):` and end with `Refs #34`.
5. Do not edit another agent's `docs/status/<agent>/` notes.
6. If you disagree with a decision, say so in the PR under **Decisions**; do
   not silently reverse it.

## Findings

| ID | Finding | Severity | Status |
|---|---|---|---|
| B0 | Mobile table kept Date/Zone/Direction headers over two columns | High (reported) | Fixed earlier in #31; re-verified |
| B1 | Failed filter change showed the previous filter's numbers under the new zone | High | Fixed, commit `d955f08` |
| B2 | Panels claimed "empty" before the first snapshot; no loading state after it | Medium | Fixed, commit `d955f08` |
| B3 | Custom range used UTC calendar days, shifting the window 6h in Dhaka | Medium | Fixed, commit `d6172ed` |
| B4 | Rail visually first below 1280 but last in DOM/tab order | Medium (a11y) | Fixed, commit `b1663d2` |
| B5 | One error announced twice (alert banner + polite status) | Low-Medium (a11y) | Fixed, commit `b1663d2` |
| B6 | Table printed UTC, "Updated" printed local time | Low | Fixed, commit `7e62009` |
| B7 | Card skeleton 108px vs 121px for cards with a status row | Low (spec §7) | Fixed, commit `d955f08` |
| B8 | Mock `generatedAt` frozen at mount, so the stale note never cleared | Low | Fixed, commit `4895788` |
| B9 | Form-control borders 1.38:1, under WCAG 1.4.11's 3:1 | Low (a11y) | Fixed, commit `b1663d2` |

## Task 1 — load state (`d955f08`)

**Root cause.** `DashboardPage` rendered `loadState.snapshot` no matter which
request key it belonged to, and its error handler kept the previous snapshot.
Panels were handed `[]` while loading, so their empty sentences rendered before
any data existed.

**Change.**
- The snapshot only renders when its key belongs to the current `search`;
  a failed filter change drops it instead of relabelling it.
- A failed **same-filter** refresh keeps the data, because it is still true for
  those filters.
- `TransactionsPanel` and `AttentionRail` accept `loading` and render
  "Loading movements…" / "Loading attention items…" instead of empty copy.
- `.indicator-card` min-height is `7.5625rem`, matching a card with a status
  row (all 7 measured 121px).

**Tests** (`src/routes/DashboardPage.test.tsx`): waiting repository shows no
empty sentence and busy skeletons; a pending filter change hides the old view;
a failed filter change hides it permanently; a failed same-filter refresh keeps
it.

**Check:** `npx vitest run src/routes/DashboardPage.test.tsx`

## Task 2 — local calendar days (`d6172ed`)

**Root cause.** `isoDate` used `toISOString()` and custom ranges expanded to
`T00:00:00.000Z`/`T23:59:59.999Z`.

**Change.** `isoDate` reads local date parts; custom `from`/`to` expand to local
midnight and local `23:59:59.999`; `rangeDays` is calendar arithmetic so DST
cannot skew it. The URL still stores plain `YYYY-MM-DD`.

**Tests** (`src/app/dashboardFilters.test.ts`): local-day expansion, `isoDate`
at 03:00 local, and Custom picked at 03:00 ending today. Tests build expected
instants from local `Date` parts, so they pass in any runner timezone.

**Check:** `npx vitest run src/app/dashboardFilters.test.ts`

## Task 3 — accessibility (`b1663d2`)

**Change.**
- `AttentionRail` is first in source order at every width. At `1280px` CSS
  `order: 1` puts it back on the right, as §5 requires.
- Errors live in the polite `role="status"` region only. The visible banner is
  a plain `div`, so the same sentence is not announced twice. This follows spec
  §8 over plan Task 2's `role="alert"` wording; see Decisions.
- New `--control-border: #6b7683` (4.62:1 on white, 4.31:1 on the page
  background) used by selects, date inputs, and buttons. Dividers keep
  `--border`.

**Tests:** `src/routes/DashboardPage.test.tsx` asserts rail-before-table in the
DOM and no `role="alert"`; `src/styles/app.test.ts` asserts the rail is not
reordered below 1280, that 1280 uses `order: 1`, and computes the border
contrast from the CSS token.

**Check:** `npx vitest run src/routes src/styles`

## Task 4 — local times (`7e62009`)

**Root cause.** `formatOccurredAt` sliced the ISO string (UTC) while
`updatedAt` used `toLocaleTimeString` (local).

**Change.** New `src/app/format.ts` exposes `formatLocalDateTime` (table) and
`formatLocalTime` ("Updated"), both `HH:mm` on the local clock.

**Tests:** `src/components/TransactionsPanel.test.tsx` builds a local instant
and expects `2026-12-07 09:05`; `src/routes/DashboardPage.test.tsx` computes the
expected `Updated HH:mm` from local parts.

**Check:** `npx vitest run src/components/TransactionsPanel.test.tsx`

## Task 5 — mock clock (`4895788`)

**Change.** `createMockDashboardRepository` reads the clock on every
`getSnapshot`; a fixed `now` option still pins tests. Fixtures are built per
call.

**Test** (`src/data/dashboardRepository.test.ts`, fake timers): two calls five
minutes apart stamp `generatedAt` five minutes apart.

**Check:** `npx vitest run src/data/dashboardRepository.test.ts`

## Browser verification

Headless Chrome via CDP against `vite preview` (not window-size screenshots:
headless clamps the window to 500px, so CDP `Emulation.setDeviceMetricsOverride`
was used).

| Width | DOM order | Visual | Headers | Card heights | Overflow |
|---|---|---|---|---|---|
| 390 | rail, table | rail above (1113 < 1720) | Date/Zone/Direction `none` | all 121 | none |
| 767 | rail, table | rail above (1067 < 1674) | Date/Zone/Direction `none` | all 121 | none |
| 768 | rail, table | rail above (670 < 1276) | all `table-cell` | all 121 | none |
| 1280 | rail, table | rail right (851 > 24) | all `table-cell` | all 121 | none |
| 1440 | rail, table | rail right (944 > 64) | all `table-cell` | all 121 | none |

Computed control border at every width: `rgb(107, 118, 131)`, 1px.

## Decisions and trade-offs

- **One issue, one branch, one PR, five commits.** The protocol asks for one
  ticket per change, but all five touch `DashboardPage.tsx` and the CSS; five
  parallel PRs would conflict. The issue body lists the groups so they can be
  reviewed one commit at a time.
- **Errors are polite, not assertive.** Spec §8 says "error and refresh results
  announced in a polite live region". The plan's Task 2 wording asked for
  `role="alert"`; spec wins (AGENTS.md "spec > plan"). If you want the urgent
  alert back, remove the error from the status region instead of adding both.
- **Rail is first in the DOM at every width.** Below 1280 this matches the
  visual order exactly. At 1280+ the rail is visually right, so reading/tab
  order is priority-first rather than left-to-right. This is deliberate: the
  spec fixes the visual layout and a dashboard should read "what needs
  attention" before the ledger. Reversing it would reintroduce B4 on mobile.
- **Custom dates are local days.** The URL stays shareable as plain dates; two
  machines in different timezones intentionally see different instants for the
  same `from`/`to`.
- **`--control-border` is new.** Dividers stay light (`--border`); only the
  boundary of controls was lifted to 3:1.

## Unverified or risky

- Real screen-reader output (VoiceOver/NVDA) was not run. The duplicate
  announcement is fixed in the live-region structure, not measured with AT.
- Slow-network rendering was reproduced with a pending promise in jsdom, not in
  a throttled browser.
- Touch targets, 1279/1280 boundary behaviour at fractional zoom, and print
  styles were not checked.
- The list routes are still placeholders; `item=`, `q=`, and `status=` are
  carried in the URL but not rendered as filters yet (#4 scope).

## Crosscheck commands

```bash
npm run verify                 # the only accepted gate
npx vitest run src/routes src/components src/app src/data src/styles
git log --oneline 58cb9d9..HEAD   # the five fix commits, oldest first
```
