import { Link } from "../app/Link";
import type { DashboardFilters } from "../app/dashboardFilters";
import { lowStockHref, pendingRequestHref } from "../app/dashboardView";
import type { ItemRow, RequestRow } from "../domain/dashboard";

export interface AttentionRailProps {
  lowStock: ItemRow[];
  pending: RequestRow[];
  filters: DashboardFilters;
  loading?: boolean;
}

const MAX_PER_GROUP = 5;

export function AttentionRail({
  lowStock: allLowStock,
  pending: allPending,
  filters,
  loading = false,
}: AttentionRailProps) {
  const lowStock = allLowStock.slice(0, MAX_PER_GROUP);
  const pending = allPending.slice(0, MAX_PER_GROUP);

  return (
    <aside className="panel panel-slot-side" aria-labelledby="attention-heading">
      <div className="panel-header">
        <h2 id="attention-heading">Needs attention</h2>
        <Link to={lowStockHref(filters)}>View inventory</Link>
      </div>

      {loading ? (
        <p className="empty-state" aria-busy="true">
          Loading attention items…
        </p>
      ) : (
        <>
          <section aria-labelledby="attention-low-stock">
            <h3 id="attention-low-stock">Low stock</h3>
            {lowStock.length === 0 ? (
              <p className="empty-state">All items above reorder level.</p>
            ) : (
              <>
                <ul className="attention-list">
                  {lowStock.map((item) => (
                    <li key={item.id}>
                      <Link
                        className="attention-link"
                        to={lowStockHref(filters, item.id)}
                      >
                        <span>{item.name}</span>
                        <span className="attention-meta">
                          {item.available} / {item.reorderLevel} {item.unit}
                        </span>
                        <span
                          className={`attention-tag attention-tag-${
                            item.available === 0 ? "critical" : "warning"
                          }`}
                        >
                          {item.available === 0 ? "Stockout" : "Low"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {allLowStock.length > MAX_PER_GROUP && (
                  <p className="attention-overflow">
                    Showing {MAX_PER_GROUP} of {allLowStock.length} items
                  </p>
                )}
              </>
            )}
          </section>

          <section aria-labelledby="attention-pending">
            <h3 id="attention-pending">Pending requests</h3>
            {pending.length === 0 ? (
              <p className="empty-state">No requests waiting.</p>
            ) : (
              <>
                <ul className="attention-list">
                  {pending.map((request) => (
                    <li key={request.id}>
                      <Link
                        className="attention-link"
                        to={pendingRequestHref(filters, request.reference)}
                      >
                        <span>{request.reference}</span>
                        <span className="attention-meta">
                          {request.zoneName} · {request.itemCount} items
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {allPending.length > MAX_PER_GROUP && (
                  <p className="attention-overflow">
                    Showing {MAX_PER_GROUP} of {allPending.length} requests
                  </p>
                )}
              </>
            )}
          </section>
        </>
      )}
    </aside>
  );
}
