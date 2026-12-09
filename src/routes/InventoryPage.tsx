import { useEffect, useMemo, useState } from "react";
import {
  inventoryBackHref,
  inventoryHref,
  parseInventoryView,
  type InventoryView,
} from "../app/inventoryView";
import { Link } from "../app/Link";
import { navigate, useLocation } from "../app/location";
import { officeName } from "../data/offices";
import { createMockInventoryRepository } from "../data/inventoryRepository";
import type { InventoryRepository, InventorySnapshot } from "../domain/inventory";

export interface InventoryPageProps {
  repository?: InventoryRepository;
  now?: () => Date;
}

interface LoadState {
  key: string;
  snapshot: InventorySnapshot | null;
  error: string | null;
}

function currentNow(): Date {
  return new Date();
}

// Load keys are `<search>#<attempt>`; kept data only belongs to its own search.
function searchOf(key: string): string {
  return key.slice(0, key.lastIndexOf("#"));
}

function emptyMessage(view: InventoryView): string {
  if (view.search !== "") return `No items match “${view.search}”.`;
  if (view.lowStockOnly) return "All items are above their reorder level.";
  return "No stock recorded for this scope.";
}

export function InventoryPage({
  repository: repositoryProp,
  now = currentNow,
}: InventoryPageProps = {}) {
  const repository = useMemo(
    () => repositoryProp ?? createMockInventoryRepository({ now: now() }),
    [repositoryProp, now],
  );
  const { search } = useLocation();
  const view = useMemo(() => parseInventoryView(search), [search]);
  const [attempt, setAttempt] = useState(0);
  const [loadState, setLoadState] = useState<LoadState | null>(null);

  const requestKey = `${search}#${attempt}`;
  const stockHidden =
    view.context?.role === "branch" && !view.context.branchStockTracking;

  useEffect(() => {
    if (stockHidden) return;
    let cancelled = false;
    const scope = view.context
      ? { kind: "office" as const, context: view.context }
      : { kind: "admin" as const };

    repository
      .getInventory({
        scope,
        search: view.search,
        lowStockOnly: view.lowStockOnly,
      })
      .then(
        (snapshot) => {
          if (!cancelled) setLoadState({ key: requestKey, snapshot, error: null });
        },
        () => {
          if (!cancelled) {
            setLoadState((previous) => ({
              key: requestKey,
              snapshot:
                previous !== null && searchOf(previous.key) === search
                  ? previous.snapshot
                  : null,
              error: "Could not load inventory.",
            }));
          }
        },
      );

    return () => {
      cancelled = true;
    };
  }, [repository, view, search, requestKey, stockHidden]);

  const isLoading = !stockHidden && loadState?.key !== requestKey;
  const sameSearch = loadState !== null && searchOf(loadState.key) === search;
  const snapshot = sameSearch ? loadState.snapshot : null;
  const error = loadState?.key === requestKey ? loadState.error : null;

  const roleLabel =
    snapshot?.roleLabel ??
    (view.context === null ? "Admin" : view.context.role === "zone" ? "Zone" : "Branch");
  const scopeLabel =
    snapshot?.scopeLabel ??
    (view.context === null ? "Central warehouse" : officeName(view.context.officeId));

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Inventory</h1>
          <p className="office-description">
            {roleLabel} · {scopeLabel}
            {stockHidden ? " · Stock tracking off" : ""}
          </p>
          {view.context !== null && (
            <p className="office-description">Synthetic data · not access control</p>
          )}
        </div>
        <Link className="btn" to={inventoryBackHref(view.context, search)}>
          Back to dashboard
        </Link>
      </header>

      <section className="panel" aria-labelledby="inventory-heading">
        <div className="panel-header">
          <h2 id="inventory-heading">Stationery catalog</h2>
          {!stockHidden && snapshot !== null && error === null && (
            <p className="empty-state">
              {snapshot.rows.length} of {snapshot.totalCount} items
            </p>
          )}
        </div>

        {stockHidden ? (
          <p className="empty-state">
            Branch stock tracking is off, so no balances are shown. Turn on stock tracking
            on the Branch dashboard to see local balances.
          </p>
        ) : (
          <>
            <div className="inventory-controls">
              <label className="filter-field" htmlFor="inventory-search">
                Search items
                <input
                  id="inventory-search"
                  type="search"
                  value={view.search}
                  onChange={(event) =>
                    navigate(inventoryHref(search, { q: event.target.value }), {
                      replace: true,
                    })
                  }
                />
              </label>
              <label className="stock-toggle">
                <input
                  type="checkbox"
                  checked={view.lowStockOnly}
                  onChange={(event) =>
                    navigate(
                      inventoryHref(search, { lowStockOnly: event.target.checked }),
                      { replace: true },
                    )
                  }
                />
                Low stock only
              </label>
            </div>

            {error !== null && (
              <div className="error-banner" role="alert">
                <p>{error}</p>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setAttempt((count) => count + 1)}
                >
                  Retry
                </button>
              </div>
            )}

            {isLoading ? (
              <div className="table-scroll" aria-busy="true">
                <p className="empty-state">Loading inventory…</p>
              </div>
            ) : snapshot === null ? null : snapshot.rows.length === 0 ? (
              <p className="empty-state">{emptyMessage(view)}</p>
            ) : (
              <div className="table-scroll">
                <table
                  className="transactions-table inventory-table"
                  aria-label="Stationery inventory"
                >
                  <thead>
                    <tr>
                      <th scope="col">SKU</th>
                      <th scope="col">Item</th>
                      <th scope="col">Unit</th>
                      <th scope="col" className="num">
                        Available
                      </th>
                      <th scope="col" className="num">
                        Reorder level
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.rows.map((row) => (
                      <tr key={row.id}>
                        <td>{row.sku}</td>
                        <td>
                          {row.name}
                          {row.available <= row.reorderLevel && (
                            <span className="inventory-status">Low stock</span>
                          )}
                        </td>
                        <td>{row.unit}</td>
                        <td className="num">{row.available}</td>
                        <td className="num">{row.reorderLevel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
