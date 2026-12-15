# Dashboard In-Depth UX Audit

- **Date:** 2026-12-15
- **Target:** Stationery Ops Dashboard (`DashboardPage`, `OfficeDashboardPage`, `AppHeader`, `DemoNavigation`, `FilterBar`, `IndicatorGrid`, `IndicatorCard`, `AttentionRail`, `TransactionsPanel`, `PipelinePanel`, `OfficePanels`, `src/styles/app.css`)
- **Live Surfaces Inspected:**
  - Admin dashboard (`http://localhost:5173/`) at desktop (`1280x800`) and mobile (`390x844`)
  - Zone dashboard (`http://localhost:5173/zone?office=zone-north`) at desktop (`1280x800`)
  - Branch dashboard (`http://localhost:5173/branch?office=branch-north-1`) at mobile (`390x844`)
- **Method:** Dual-agent synthesis (`5a79139f-255a-473c-b2c1-9b1e2737f7a3` unanchored design review + `8e70c097-db4b-485b-b0b5-3b120bc17757` `impeccable detect --json` & technical audit + `643e9698-8839-49dd-9e69-7c64336d3b68` live browser inspection)

---

## Executive Summary

| Scorecard | Score | Rating Band | Summary |
|---|---:|---|---|
| **UX Heuristics (Nielsen's 10)** | **20 / 40** | **Acceptable** | Significant UX improvements needed around navigation context, guardrails, status feedback, and filter clarity |
| **Technical Quality Audit** | **11 / 20** | **Acceptable** | 2 live WCAG AA contrast failures from legacy CSS bleed, systematic sub-11px UI text, and mobile layout crowding |
| **Cognitive Load Checklist** | **5 / 8 failed** | **High** | Fails Single focus, Chunking, One thing at a time, Minimal choices, and Working memory |

**Total Findings:** **27** (`2` P0 · `11` P1 · `10` P2 · `4` P3)

**Overall Impression:** The ledger aesthetic (warm paper `#f4efe4`, near-black ink `#17140f`, double-ruled account heads, single oxide-red accent `#a33a2a`, tabular numerals, no shadows or gradients) is restrained, domain-authentic, and far stronger than a generic SaaS card wall. The biggest UX failures stem from **half-finished CSS migration debt and structural navigation friction**: ~785 lines of pre-redesign CSS in `src/styles/app.css` still leak into the layout and break contrast, the 12-item sidebar silently drops Zone/Branch context on navigation, sub-10px labels blur on stakeholder screen-shares, and mobile header/demo chrome consumes **515–670px** of an `844px` phone viewport.

---

## Scorecards

### 1. Nielsen's 10 Heuristics (20 / 40 — Acceptable)

| # | Heuristic | Score | Path to Next Point |
|---|-----------|:-----:|--------------------|
| 1 | Visibility of System Status | **2 / 4** | `F4, F7, F18 -> 3` (`F3, F10 -> 4`) |
| 2 | Match Between System and Real World | **3 / 4** | `F12, F17 -> 4` |
| 3 | User Control and Freedom | **2 / 4** | `F2, F16 -> 3` (`F1 -> 4`) |
| 4 | Consistency and Standards | **2 / 4** | `F2, F5, F8, F11, F15 -> 3` (`F13, F14, B8-B12 -> 4`) |
| 5 | Error Prevention | **2 / 4** | `F1, F3 -> 3` |
| 6 | Recognition Rather Than Recall | **2 / 4** | `F6, F10, F13 -> 3` |
| 7 | Flexibility and Efficiency of Use | **1 / 4** | `F14, F20 -> 2` (`B4, B13-B15 -> 3`) |
| 8 | Aesthetic and Minimalist Design | **3 / 4** | `F6, F9, F21 -> 4` |
| 9 | Help Users Recognize, Diagnose, and Recover from Errors | **2 / 4** | `F3, F18 -> 3` |
| 10 | Help and Documentation | **1 / 4** | `F19 -> 2` |
| **Total** | | **20 / 40** | **Acceptable** (significant improvements needed) |

### 2. Technical Quality Audit (11 / 20 — Acceptable)

| # | Dimension | Score | Key `file:line` Evidence |
|---|-----------|:-----:|--------------------------|
| 1 | **Accessibility** | **2 / 4** | Core ink/paper (`16.02:1`), muted text (`6.52:1`), accent (`5.73:1`), and status tags (`6.27:1`–`7.31:1`) are strong, and live regions/table landmarks exist (`DashboardPage.tsx:133`, `OfficeDashboardPage.tsx:179`, `IndicatorCard.tsx:86-96`). **Docked for:** active `.report-tabs a[aria-current="page"]` = **2.80:1** (`app.css:697-700`, `1283-1286`), dark-rail `:focus-visible` = **2.69:1** (`app.css:51-54`, `813-815`), 21–32 sub-11px labels/view, missing skip-to-main link (`App.tsx:99-105`), silent custom-date rejection (`FilterBar.tsx:62-69`), missing `<section aria-labelledby>` in `OfficePanels.tsx:36`, and no `prefers-reduced-motion` guard. |
| 2 | **Performance** | **3 / 4** | Lean dependencies (`react` + `react-dom` only in `package.json:16-19`, no chart/UI framework bloat). **Docked for:** all 18 route modules statically imported in `App.tsx:10-27`, un-removed `backdrop-filter: blur(8px)` on opaque `.app-header` (`app.css:106`), ~785 lines of dead/overridden legacy CSS (`app.css:1-785`), unthrottled `window` `focus` refetches (`DashboardPage.tsx:86-92`, `OfficeDashboardPage.tsx:87-91`), and unmemoized sorting in `TransactionsPanel.tsx:34`. |
| 3 | **Theming** | **2 / 4** | Ledger hex values match `DESIGN.md:5-22`. **Docked for:** missing `src/styles/tokens.css`, two conflicting `:root` blocks (`app.css:1-26` vs. `app.css:793-818`), missing `color-scheme: light`, and ~10 hardcoded hex colors (`#8a5300` at `L400` & `L589`, `#fff4e5` at `L590`, `#332d23` at `L891`, `#262219` at `L938`, `#f7f1e3` at `L1239`). |
| 4 | **Responsive Design** | **2 / 4** | Zero document-level horizontal overflow on `1280x800` and `390x844`; `.table-scroll` (`app.css:467-470`) and mobile `.cell-detail` collapse (`app.css:494-506`) prevent table breakage. **Docked for:** mobile chrome bloat (`~515px` Admin / `~670px` Branch of `844px`), clipped `"ADJUSTM"` mobile nav (`app.css:964-970`), Zone desktop column imbalance (`210%` vs `58%`), dead `@media (min-width: 1100px)` KPI rules, `17px`-tall `.panel-header a` & table links (`< 24px` WCAG 2.5.8), and mid-token wraps (`2026-12-` / `14`, `DEL-BRANCH-NORTH-` / `1-01`). |
| 5 | **Implementation Integrity** | **2 / 4** | Source scan is `0/0` clean. **Docked for:** 4 live cascade/specificity collisions in `app.css` (`.transactions-table thead th` at `L604-610` outranking `L1190-1199`; `@media (min-width: 1100px)` at `L1115-1132` overridden by base rules at `L1134-1166`; `.report-tabs` contrast cascade; `.attention-link` inheriting `border-radius: 6px; background: var(--bg)` from `L522-525`), plus untinted `.indicator-status-*` violating `DESIGN.md:108-109` and `backdrop-filter` violating `DESIGN.md:176`. |

---

## Design Specificity Verdict

- **Design Specificity:** **Mostly grounded in the product, with structural SaaS-template leftovers.** The warm-paper stock ledger palette, ruled tables, and three-tier `Branch → Zone → Admin` role/stock flows are unmistakably built for Stationery Ops (`PRODUCT.md`). However, the shell and Admin top band still carry generic admin-template habits: a flat 12-item sidebar treating operational and configuration routes equally, a flat 7-column KPI strip combining Central stock (`3`) with Zone-scoped requests (`4`), and ~785 lines of leftover blue-SaaS CSS still affecting live selectors.
- **Deterministic CLI Source Scan (`impeccable detect --json` across 11 TSX files):** Exit `0` — `0` findings.
- **Deterministic CLI URL Scans (`impeccable detect --json`):**

| Target URL | Viewport | Exit | Total | Rule Breakdown & Verification |
|---|---|---:|---:|---|
| `http://localhost:5173` | `1280x800` | `2` | **33** | `undersized-ui-text`: **31** (`8.64px`–`10.24px`, true positive) · `tiny-text`: **1** (`p.pipeline-foot` `11.52px`, true positive) · `cream-palette`: **1** (`#f4efe4`, contextual false positive — intentional `DESIGN.md` ground) |
| `http://localhost:5173` | `390x844` | `2` | **35** | `undersized-ui-text`: **32** (true positive) · `tiny-text`: **1** (`11.52px`, true positive) · `straggler`: **1** (`p.pipeline-foot` `"range"` orphan on line 2, 9% measure, true positive) · `cream-palette`: **1** (false positive) |
| `http://localhost:5173/zone?office=zone-north` | `1280x800` | `2` | **23** | `undersized-ui-text`: **21** (true positive) · `first-viewport-column-overflow`: **1** (`div.dashboard-panels.office-panels` `210%` vs `58%`, true positive) · `cream-palette`: **1** (false positive) |
| `http://localhost:5173/branch?office=branch-north-1` | `390x844` | `2` | **23** | `undersized-ui-text`: **22** (true positive) · `cream-palette`: **1** (false positive) |

- **Live Browser Metrics Summary (`643e9698`):**
  - Admin `1280x800`: `0` overflowing elements; Demo bar `~148px` (`18.5%` of viewport); KPI card heights vary `99px`–`151px`; `40/47` targets `< 44px`, `12/47` `< 24px` (`17px` links).
  - Admin `390x844`: `0` document overflow, but top nav clips `"ADJUSTM"` mid-word with 9 of 12 links offscreen (`x=299..1149`); chrome takes `~515px` before KPIs (`body` height `2785px`).
  - Zone `1280x800`: `0` overflowing elements; `DASHBOARD` nav lacks active highlight; right column empty from `y=1000..2230`; `55/62` targets `< 44px`, `30/62` `< 24px`.
  - Branch `390x844`: `0` document overflow; sticky header (`~155px`) + Demo bar (`~205px`) + title/filters/Q-01 checkbox (`~310px`) use `~670px` of `844px` (`body` height `3156px`); `41/48` targets `< 44px`, `17/48` `< 24px` (including `13x13px` native checkbox); mid-date (`2026-12-` / `14`) and mid-ID (`DEL-BRANCH-NORTH-` / `1-01`) wraps.

---

## Cognitive Load Assessment

### Cognitive Load Checklist (5 Failures / 8 — High Cognitive Load)

| # | Criterion | Result | Evidence |
|---|-----------|:------:|----------|
| 1 | **Single focus** | **Fail** | Above the fold on `DashboardPage.tsx`, 12 rail links, 3–4 demo controls, 3–5 filters, 7 KPI links, 5 pipeline stages, up to 10 attention links, and 10 transaction rows compete at once; Demo bar sits above `<h1>` on every page (`App.tsx:102`). |
| 2 | **Chunking (<=4 per group)** | **Fail** | `AppHeader.tsx:4-17` renders 12 flat nav links; `IndicatorGrid.tsx:14` renders 7 flat KPI cells; `PipelinePanel.tsx:25-35` renders 5 stages; `AttentionRail.tsx:13` renders up to 5 items per group (10 total). |
| 3 | **Grouping** | **Pass** | Ruled `.panel` sections, `.app-header` ink rail, `.demo-bar` double rule, and `AttentionRail.tsx:35-83` subheadings visually separate areas. |
| 4 | **Visual hierarchy** | **Pass** | Double-ruled `<h1>` (`app.css:1038-1045`), large tabular metrics (`1.55rem`–`1.9rem`), and oxide accents direct attention top-to-bottom (weakened inside the 7-card equal KPI strip). |
| 5 | **One thing at a time** | **Fail** | Role/actor switching, Zone/Date scoping, alert triage, and ledger reading overlap without explicit scope boundaries. |
| 6 | **Minimal choices (<=4)** | **Fail** | Sidebar (`12`), KPI strip (`7` on Admin/Zone), and Attention panel (`up to 10`) exceed Cowan's <=4 working-memory limit. |
| 7 | **Working memory** | **Fail** | Users must remember which 4 of 7 KPIs respond to Zone filter (`IndicatorCard.tsx:43-48`), that Date range affects only Recent transactions on Admin, and their prior Zone/Branch context before clicking any sidebar link (`AppHeader.tsx:4-17`). |
| 8 | **Progressive disclosure** | **Pass** | Custom dates (`FilterBar.tsx:107-128`), Office selector (`DemoNavigation.tsx:51-73`), and Branch stock tracking toggle (`OfficeDashboardPage.tsx:161-177`) appear conditionally. |

### Visible Options at Decision Points

| Decision Point | Visible Options | Memory Load Band | Source |
|---|---:|---|---|
| Sidebar navigation (`AppHeader`) | **12 links** | Overloaded (`8+`) | `AppHeader.tsx:4-17` |
| Demo bar (`DemoNavigation`) | **3–4 controls** | Manageable (`<=4`) | `DemoNavigation.tsx:39-101` |
| Filter bar (`FilterBar`) | **3** default (`5` custom; `2–4` Office) | Manageable to Pushing (`3–5`) | `FilterBar.tsx:73-132` |
| KPI strip (`IndicatorGrid`) | **7** (Admin/Zone), **4** (Branch no tracking) | Pushing (`5–7`) / Manageable (`4`) | `IndicatorGrid.tsx:14`, `OfficeDashboardPage.tsx:117` |
| Needs attention (`AttentionRail` / `OfficePanels`) | Up to **10 links** / **3 subsections** | Overloaded (`8+`) | `AttentionRail.tsx:13,21-22`, `OfficePanels.tsx:112-186` |

---

## Emotional Journey & What's Working

### Emotional Journey
- **Opening:** Warm paper, ruled tables, and tabular numbers project operational credibility immediately.
- **Peak:** Clicking any KPI card, attention link, or transaction drills into filtered lists/ledgers with URL state preserved (`dashboardView.ts:15-65`), validating auditability in one click.
- **Emotional Valleys:**
  1. Single-click `Reset demo data` (`DemoNavigation.tsx:92-101`) wipes all created requests, catalog edits, and policy toggles silently with no confirmation, undo, or toast.
  2. Clicking any sidebar link while in Zone/Branch mode silently drops `?role`/`?office` and jumps back to Admin (`AppHeader.tsx:4-17`); switching Demo view back to Admin also clears active date filters (`DemoNavigation.tsx:21-23`).
  3. Clicking `Refresh` (`DashboardPage.tsx:99-102`) produces zero visible feedback to sighted users; inverted custom dates (`From > To`, `FilterBar.tsx:62-69`) silently keep stale results on screen.
  4. `AttentionRail.tsx:13,21-22` truncates lists at 5 items silently with no count or `"View all"` cue.

### What's Working Well
1. **URL-backed filters & context (`src/app/dashboardFilters.ts:59-89`, `src/app/officeView.ts:31-63`):** Filters, office IDs, and `stock=on` survive reloads, back navigation, and drill-downs.
2. **Meaningful domain empty states (`src/components/IndicatorCard.tsx:32-40`, `src/components/AttentionRail.tsx:38,65`):** `"All items above reorder level"`, `"Nothing approved awaiting dispatch"`, and `"No stock in transit"` replace ambiguous `0`s with operational status.
3. **Core table & ledger contrast (`src/styles/app.css:793-818`, `TransactionsPanel.tsx:53-72`):** Strong ink/paper legibility (`16.02:1`), semantic `<th scope="col">`, `tabular-nums`, and proper `aria-labelledby` sections on Admin.

---

## Priority Issues

### 1. [B1, B2 · P0] Live WCAG AA Contrast Failures from Legacy CSS Cascade
- **Where:** `src/styles/app.css:51-54, 697-700, 813-815, 1283-1286`
- **What:** Pre-redesign SaaS styles collide with Ledger overrides: (a) active `.report-tabs a[aria-current="page"]` inherits `background: var(--accent)` (`#a33a2a`) under `color: var(--text)` (`#17140f`), yielding **2.80:1** contrast (fails WCAG AA 4.5:1); (b) `:focus-visible` uses `#a33a2a` over the dark rail `#1b1813`, yielding **2.69:1** contrast (fails WCAG 2.2 3:1 focus minimum).
- **Why it matters:** Keyboard-only users lose visibility of focus in the primary navigation rail, and active report tabs fail readability contrast.
- **Fix:** Override `.app-header :focus-visible` to `var(--rail-text)` (`#f4efe4`), set `background: transparent` on `.report-tabs a`, and delete the ~785 lines of superseded legacy CSS (`app.css:1-785`).
- **Suggested command:** `/impeccable audit` + `/impeccable polish`

### 2. [F2, F6 · P1] Sidebar Drops Zone/Branch Context, Loses Active State, and Overloads Working Memory
- **Where:** `src/components/AppHeader.tsx:4-49`, `src/styles/app.css:919-946, 964-978`
- **What:** All 12 navigation items sit in one flat list pointing to static Admin paths (`/`, `/inventory`, `/requests`, etc.). On `/zone` and `/branch`, no rail link matches `aria-current="page"`, clicking any rail link silently discards `?role` and `?office` back to Admin, and on mobile (`390px`) the horizontal strip clips `"ADJUSTM"` mid-word while hiding 9 links offscreen.
- **Why it matters:** Zone and Branch users get silently kicked into Admin data mid-workflow, and 12 ungrouped links violate working-memory limits.
- **Fix:** Group navigation into 3–4 workflow sections (*Overview*, *Requests*, *Stock*, *Admin*), match `/zone` and `/branch` to `Dashboard` for `aria-current="page"`, preserve active `OfficeContext` query params across rail navigation, and add a scroll-fade indicator or menu drawer on mobile.
- **Suggested command:** `/impeccable layout`

### 3. [F9 · P1] Systematic Sub-11px Micro-Typography Across Ledger Labels (`8.6px`–`10.2px`)
- **Where:** `src/styles/app.css:893, 1010, 1154, 1177, 1195, 1358, 1397, 1413, 1457, 1473`; `DESIGN.md:29-33`
- **What:** Rendered scans flagged 21–32 undersized UI text elements per route: `.attention-tag` (`8.64px`), mobile `.demo-bar .filter-field` (`8.8px`), `.indicator-status`/`.pipeline-label`/`.status-pill` (`9.28px`), `.indicator-label`/`.indicator-unit`/`.rail-note` (`9.6px`), and `.panel h3` (`10.24px`).
- **Why it matters:** Primary users are stakeholders in live walkthrough screen-shares (`PRODUCT.md`); sub-10px tracked uppercase labels turn blurry under video compression and fail low-vision legibility.
- **Fix:** Raise uppercase UI labels/tags to `>= 0.6875rem` (`11px`) and captions/subheadings to `>= 0.75rem` (`12px`), and update `DESIGN.md` tokens accordingly.
- **Suggested command:** `/impeccable typeset`

### 4. [F1, F3, F4, F7 · P1] Missing Confirmation, Validation, and Visibility Feedback
- **Where:** `src/components/DemoNavigation.tsx:92-101`, `src/components/FilterBar.tsx:62-69, 107-128`, `src/routes/DashboardPage.tsx:99-102, 133-135`, `src/components/AttentionRail.tsx:13-22`
- **What:**
  1. `Reset demo data` performs a destructive reset on a single click with no confirmation, undo, or visible confirmation.
  2. Inverted custom date ranges (`From > To`) fail silently in `FilterBar` with no `aria-invalid` or inline error.
  3. Clicking `Refresh` gives zero visible feedback to sighted users (`Dashboard refreshed` is only rendered inside `.visually-hidden`).
  4. `AttentionRail` silently slices `Low stock` and `Pending requests` to 5 items with no total count or `"View all"` link.
- **Why it matters:** Presenters risk wiping demo data accidentally, misreading stale numbers under invalid date inputs, clicking `Refresh` repeatedly, or missing item #6 in stockout triage.
- **Fix:** Add two-step inline confirmation + polite toast on reset; enforce `min`/`max` + inline `role="alert"` + `aria-invalid="true"` on custom dates; render an always-visible `Updated HH:MM` timestamp; show total counts and `"View all"` links above 5 items.
- **Suggested command:** `/impeccable harden`

### 5. [F5, F8, B4, B5 · P1] Responsive Compression, Broken Branch Grid, Tab-Order Inversion, and Small Hit Targets
- **Where:** `src/styles/app.css:559-566, 964-978, 1105-1132, 1315-1319, 1460-1469`; `src/components/OfficePanels.tsx:103-276`; `src/routes/DashboardPage.tsx:160-172`
- **What:**
  - On `390x844`, sticky header + stacked Demo bar + Filter bar consume **~515px** (Admin) to **~670px** (Branch) before KPIs appear.
  - `.indicator-grid` hardcodes 7 desktop columns and `li:last-child { grid-column: span 2 }`, breaking 4-card Branch layouts (3 dead columns at `>=1100px`, awkward orphan span on tablet) and causing uneven `99px`–`151px` KPI card baselines across all views.
  - Zone `1280x800` stacks 4 tables (`210%` height) beside a short `<aside>` (`58%` height), leaving empty right-column space.
  - `.panel-slot-side { order: 1 }` visually moves Needs Attention right while keeping it first in keyboard Tab order.
  - `17px`-tall `.panel-header a` and table reference links fall below WCAG 2.5.8 `24px` target height; mobile controls drop to `30–36px`.
- **Why it matters:** Mobile users see almost no data above the fold, Branch views look broken structurally, and keyboard Tab focus jumps right-to-left unexpectedly.
- **Fix:** Collapse the mobile Demo bar into a compact toggle/drawer and slim/un-stick mobile header; make `.indicator-grid` responsive (`auto-fit` / `--indicator-count`) with uniform baseline tracks; flow secondary Zone panels full-width below row 1; align DOM order with visual order (remove `order: 1`); pad links to `>= 24px` (`44px` on touch).
- **Suggested command:** `/impeccable adapt` + `/impeccable layout`

---

## Persona Red Flags

- **Alex (Impatient Power User):** Must Tab through 15–16 rail/demo controls with no skip link (`F20`); clicks static pipeline stages expecting drill-down (`F14`); clicks `Refresh` repeatedly because nothing visibly changes (`F4`); loses date filters when switching back to Admin (`F16`).
- **Sam (Accessibility-Dependent User):** Dark-rail focus ring is `2.69:1` (`B2`); active report tabs are `2.80:1` (`B1`); `order: 1` reverses visual vs. Tab order (`F5`); no skip-to-main link (`F20`); missing `aria-current="page"` on `/zone` and `/branch` (`F2`); partial indicator errors aren't announced on Admin (`F18`); `From > To` gives no `aria-invalid`/`role="alert"` (`F3`).
- **Riley (Deliberate Stress Tester):** One click on `Reset demo data` wipes the session silently (`F1`); inverted custom dates leave misleading values in inputs (`F3`); 4-card Branch grid leaves 3 dead columns (`F8`); lists >5 truncate silently (`F7`); mobile transaction dates disappear (`F12`).
- **Priya (Walkthrough Stakeholder, VP Ops):** Admin Zone/Date filter scope is ambiguous (`F10`); `9px` labels blur over Zoom/Meet (`F9`); Admin lacks the tier subtitle that Zone/Branch display (`F19`); `"1 deliveries"` grammar slip undermines polish (`F17`).
- **Tariq (Zone Inventory Manager):** Clicking `Inventory` or `Requests` from `/zone` silently drops him into Admin data with no active rail highlight (`F2`); Zone `Needs attention` drops `Stockout`/`Low` tags and `Request pipeline` (`F14`, `F15`).

---

## Minor Observations, Systemic Patterns & Provocative Questions

### Systemic Patterns
- **Dual-theme CSS residue:** ~785 lines of un-deleted legacy styles (`app.css:1-785`) still win specificity battles over `.transactions-table thead th`, `.report-tabs a[aria-current="page"]`, `.attention-link`, and `@media (min-width: 1100px)` KPI rules.
- **Admin vs. Office component drift:** `AttentionRail` and `OfficePanels`, plus `DashboardPage` and `OfficeDashboardPage`, diverge on `.panel-header` borders, low-stock item links, status tags, partial-error announcements, and mobile transaction timestamps.
- **Desktop-only figure polish:** `TransactionsPanel` omits `num` (right-alignment) on Quantity (`F11`) and drops timestamps on mobile (`F12`), while `OfficePanels` wraps mid-date and mid-ID on narrow screens.

### Questions to Consider
1. **Demo bar placement:** Should `DemoNavigation` sit above `<h1>` with a heavier 3px double rule than actual data panels, or move into a compact collapsible strip / dark-rail footer so product content owns the top of every viewport?
2. **KPI strip architecture:** Why flatten 3 Central Stock KPIs and 4 Zone-scoped Request KPIs into one 7-column strip instead of splitting **Central Stock (3)** and **Request Flow (4)**—solving filter-scope ambiguity (`F10`), cognitive chunking, and the 4-card Branch grid (`F8`) together?
3. **Context-aware navigation:** Should the rail preserve active `?role` & `?office` context across sections and organize links into workflow groups instead of resetting Zone/Branch actors back to Admin on click?

---

## All Findings (27 Total: 2 P0 · 11 P1 · 10 P2 · 4 P3)

| ID | P | Category / H | Where | What | Fix |
|----|---|--------------|-------|------|-----|
| B1 | P0 | A11y | `src/styles/app.css:697-700, 1283-1286` | Active `.report-tabs` contrast **2.80:1** (`#17140f` on `#a33a2a`) | Reset `background: transparent` on `.report-tabs a` |
| B2 | P0 | A11y | `src/styles/app.css:51-54, 813-815` | Dark-rail `:focus-visible` contrast **2.69:1** (`#a33a2a` on `#1b1813`) | Override `.app-header :focus-visible` to `var(--rail-text)` |
| F1 | P1 | H5 / H3 | `src/components/DemoNavigation.tsx:92-101` | Single-click `Reset demo data` wipes state silently | Add two-step inline confirmation + polite status toast |
| F2 | P1 | H3 / H4 | `src/components/AppHeader.tsx:4-49` | Sidebar drops Zone/Branch params & loses active state on `/zone`, `/branch` | Map `/zone` & `/branch` to active `Dashboard`; preserve office params |
| F3 | P1 | H9 / H5 | `src/components/FilterBar.tsx:62-69, 107-128` | Inverted custom dates (`From > To`) silently ignored | Add `min`/`max`, `aria-invalid`, and inline `role="alert"` |
| F4 | P1 | H1 | `src/routes/DashboardPage.tsx:99-102, 133-135` | `Refresh` gives zero visible feedback to sighted users | Render always-visible `Updated HH:MM` timestamp |
| F5 | P1 | H4 / A11y | `src/styles/app.css:559-566`, `DashboardPage.tsx:160-172` | `.panel-slot-side { order: 1 }` reverses visual vs. Tab order | Align JSX DOM order with visual left-to-right order |
| F6 | P1 | H8 / H6 | `src/components/AppHeader.tsx:4-17`, `app.css:964-970` | 12 flat ungrouped nav links; mobile clips `"ADJUSTM"` | Group into 3–4 rail sections; add mobile scroll cue or drawer |
| F7 | P1 | H1 / H6 | `src/components/AttentionRail.tsx:13-22` | Silently caps Low stock & Pending lists at 5 items | Show total count in subheading + `"View all"` link |
| F8 | P1 | H4 / Resp | `src/styles/app.css:1105-1132`, `OfficeDashboardPage.tsx:117` | Hardcoded 7-col desktop & `last-child span 2` break 4-card Branch & stagger baselines | Use `auto-fit`/count-aware grid + consistent card header/metric tracks |
| F9 | P1 | H8 / A11y | `src/styles/app.css:893-1473`, `DESIGN.md:29-33` | 21–32 sub-11px UI labels (`8.64px`–`10.24px`) per route | Raise floor to `11px`–`12px` and sync `DESIGN.md` |
| B4 | P1 | Resp / A11y | `src/styles/app.css:1315-1319, 1460-1469` | `17px` `.panel-header a` & table links fail WCAG 2.5.8 `24px`; mobile chrome `515–670px` | Pad links to `>=24px` (`44px` touch); collapse mobile Demo bar |
| B5 | P1 | Resp | `src/components/OfficePanels.tsx:103-276` | Zone desktop `.office-main` `210%` vs `<aside>` `58%` leaves dead column | Flow secondary Zone panels full-width below opening 2-col row |
| F10 | P2 | H6 / H1 | `src/routes/DashboardPage.tsx:121-131`, `IndicatorCard.tsx:42-48` | Zone/Date filter scope not visually clear on Admin | Split Central Stock vs. Request KPIs or show inline scope note |
| F11 | P2 | H4 | `src/components/TransactionsPanel.tsx:65-88` | Quantity column left-aligned instead of right-aligned | Add `num` class to Quantity `th` and `td` |
| F12 | P2 | H2 / Resp | `src/components/TransactionsPanel.tsx:74-80`, `OfficePanels.tsx` | Mobile transaction dates vanish; mid-date/ID wraps on Office | Include timestamp in `.cell-detail`; `white-space: nowrap` on dates/IDs |
| F13 | P2 | H6 / H4 | `src/components/IndicatorCard.tsx:93-117`, `app.css:399-405` | No at-rest link cue on KPI cards; `.indicator-status-*` untinted | Add subtle `->` affordance; apply `--warning-bg`/`--danger-bg` |
| F14 | P2 | H7 / H4 | `src/components/PipelinePanel.tsx:25-35`, `OfficeDashboardPage.tsx` | Pipeline stages not clickable; omitted on Office dashboards | Make stages `<Link>`s to filtered `/requests` |
| F15 | P2 | H4 | `AttentionRail.tsx` vs `OfficePanels.tsx:105-132` | Admin/Office diverge on item links, severity tags, `.panel-header` | Unify `item.id` links, severity tags, and header markup |
| F16 | P2 | H3 | `src/components/FilterBar.tsx:71`, `DemoNavigation.tsx:20-24` | No `Reset filters` control; switching to Admin drops date filters | Show `Reset filters` when `!isDefaultFilters`; pass `filtersToSearch` |
| F17 | P2 | H2 | `TransactionsPanel.tsx:82-89`, KPI units | Raw lowercase `in`/`out`/`adjustment`; `"1 deliveries"` grammar bug | Humanize direction/status strings; fix singular/plural inflection |
| F18 | P2 | H1 / H9 | `src/routes/DashboardPage.tsx:75, 109-113, 137-144` | Missing partial-error announcement & stale-data clarity on Admin | Port `partialError` announcement; state last-loaded time on refresh fail |
| F19 | P2 | H10 | `src/routes/DashboardPage.tsx:121-131` | No tier orientation subtitle on Admin | Add 1-line subtitle matching Zone/Branch dashboards |
| F20 | P2 | H7 / A11y | `src/App.tsx:99-105` | No skip-to-main link before 15–16 rail/demo controls | Add focus-visible `"Skip to main content"` link to `#main-content` |
| B8–B12 | P2 | Integrity / Theme | `src/styles/app.css:1-785`, `OfficePanels.tsx:36` | Legacy CSS overrides (`thead th`, `@media 1100px`, `backdrop-filter`), hardcoded hex, missing `aria-labelledby`/`role="alert"` | Extract `tokens.css`, delete legacy CSS, add landmark/alert ARIA |
| F21 | P3 | H8 | `src/styles/app.css:1066, 1405` | Half-width `.panel h2` border & 3-col grid on 2-child attention rows | Move rule to `.panel-header`; use 2-col grid default |
| B13–B15 | P3 | Perf / Polish | `src/App.tsx:10-27`, `app.css:1386`, `TransactionsPanel.tsx:34` | Eager route imports, no `prefers-reduced-motion`, `"range"` straggler on `390px`, unmemoized sort | `React.lazy` routes, reduced-motion query, `text-wrap: pretty`, `useMemo` |

---

## Recommended Remediation Order

1. **[P0] `/impeccable audit`** — Fix dark-rail `:focus-visible` (`2.69:1`) and `.report-tabs` (`2.80:1`) contrast, prune superseded legacy CSS (`app.css:1-785`), fix `.panel-slot-side { order: 1 }` Tab inversion, and add a skip link + `aria-labelledby` landmarks.
2. **[P1] `/impeccable typeset`** — Lift sub-11px UI labels (`8.64px`–`10.24px`) to `11px`–`12px` across `app.css` and `DESIGN.md`, fix `num` right-alignment and `"1 deliveries"` grammar, and apply `text-wrap: pretty` to `.pipeline-foot`.
3. **[P1] `/impeccable harden`** — Add inline confirmation + feedback for `Reset demo data`, `min`/`max` + error alerts for custom dates, visible `Updated HH:MM` on `Refresh`, and full counts + `"View all"` links for `Needs attention`.
4. **[P1] `/impeccable layout` & `/impeccable adapt`** — Group the 12 sidebar links while preserving Zone/Branch context across routes, make mobile header/Demo bar compact, fix 4-card Branch KPI grid & baseline alignment, balance Zone desktop panels, and bring interactive targets to `>=24px` (`44px` on touch).
5. **[Final] `/impeccable polish`** — Unify Admin vs. Office `Needs attention` markup, make `PipelinePanel` stages clickable, preserve date filters when returning to Admin, lazy-load secondary routes, and re-run `impeccable detect` + `npm run verify`.
