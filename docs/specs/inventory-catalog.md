# Spec: Stationery catalog and office inventory

**Issue:** #40 · **Milestone:** M1 Core inventory
**BRD:** §6.2 (FR-06, FR-07), §6.3 (FR-08, FR-09), §6.1 (FR-02, FR-03, FR-04)
**Depends on:** `docs/specs/office-dashboards.md` (#37). This slice reuses its
`OfficeContext`, synthetic office records, and `officeHref` drill links.

## Intent

The Admin, Zone, and Branch dashboards already send their Total items, Available
stock, and Low stock cards to `/inventory` (`src/app/dashboardView.ts`,
`src/app/officeView.ts`). That route is still the shared filtered placeholder.
This slice turns the drill-through into a real read-only catalog and supplies the
catalog read model that requests and approvals will reference later.

## Scope

- A typed `InventoryRepository` over synthetic fixtures, separate from the admin
  and office dashboard repositories.
- A `/inventory` page with a search field, a low-stock filter, and a table of
  SKU, name, unit, available, and reorder level.
- Two scopes:
  - **Admin** (`/inventory`, no `role`): the central warehouse catalog.
  - **Office** (`/inventory?role=zone|branch&office=<id>`): only that office's
    balance rows.
- Branch rows are absent unless `stock=on`; a notice replaces the table.
- Search (`q`) and the low-stock filter (`status=low`) live in the URL, so card
  drills and reloads arrive filtered.
- A return link restores the originating dashboard and its date window.
- Loading, empty, error + retry, and office-isolation behavior.

## Out of scope

- Creating, editing, or deactivating items; stock adjustments; transfers;
  requests; approvals; receiving.
- Authentication. The demo `role`/`office`/`stock` URL model is the stand-in.
- Pagination, sort controls, exports, charts, and branch-stock configuration.

## Contracts

```ts
type InventoryScope = { kind: "admin" } | { kind: "office"; context: OfficeContext };

interface InventoryQuery {
  scope: InventoryScope;
  search: string; // raw input; repository trims and matches case-insensitively
  lowStockOnly: boolean;
}

interface InventoryRow extends ItemRow {
  officeId: string;
  officeName: string;
}

interface InventorySnapshot {
  scopeLabel: string; // "Central warehouse" | resolved office name
  roleLabel: string; // "Admin" | "Zone" | "Branch"
  generatedAt: string;
  rows: InventoryRow[]; // after search and filter
  totalCount: number; // rows owned by the scope, before search/filter
  lowStockCount: number; // low rows owned by the scope, before search/filter
  stockHidden: boolean; // branch with stock tracking off
}

interface InventoryRepository {
  getInventory(query: InventoryQuery): Promise<InventorySnapshot>;
}
```

- Low stock is `available <= reorderLevel`; equality counts (BRD "minimum stock").
- Default order is name, then SKU. Low-stock order is zero stock first, then
  largest shortfall, then name, matching the dashboard attention rail.
- Admin uses the central dashboard fixture. Office scopes use the office fixture
  filtered by `officeId`; a sibling or another zone can never appear.
- The page never renames or re-totals another scope's data.

## URL and navigation

- `q` holds the search text; `status=low` holds the filter. Both round-trip.
- Preserve spaces in the controlled input and URL while typing; only the
  repository's matching term is trimmed, so multiword names can be entered.
- Editing search or filter replaces the history entry; the back button returns to
  the dashboard, not through every keystroke.
- Office return link: `officeDashboardHref(context, filters)`, preserving role,
  office, date window, and `stock=on`.
- Admin return link: `/` or `/?<filters>` when the admin filters are non-default.
- Invalid `role` or a mismatched `office` falls back through the same
  `resolveOfficeContext` rules as the office dashboards.

## States

- **Loading:** a busy table region with "Loading inventory…"; no layout jump.
- **Error:** banner with "Could not load inventory." and a Retry button. Retry
  keeps the filters and reloads only the data.
- **Empty:** "No stock recorded for this office." when the scope owns no rows;
  "No items match “<q>”." when search excludes everything; "All items are above
  their reorder level." when the low-stock filter excludes everything.
- **Stock off:** branch roles without `stock=on` render a labelled notice and no
  table; the repository is not asked for hidden balances.
- **Isolation:** results from a previous office or search may not replace the
  current view's data; late responses are cancelled.

## Acceptance

- [ ] `/inventory` shows SKU, name, unit, available, and reorder level for the
      resolved scope.
- [ ] Search and low-stock filtering round-trip through the URL and work from
      dashboard card links.
- [ ] A zone or branch sees only its own rows; admin sees central rows.
- [ ] Branch stock off hides every balance and shows the notice.
- [ ] Loading, empty, error + retry, and office isolation are covered by tests.
- [ ] `npm run verify` passes with output in the PR.
