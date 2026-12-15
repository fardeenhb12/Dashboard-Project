import { Link } from "../app/Link";
import { formatLocalDateTime } from "../app/format";
import type { DashboardFilters } from "../app/dashboardFilters";
import { officeHref } from "../app/officeView";
import { officeName } from "../data/offices";
import type {
  OfficeContext,
  OfficeRequest,
  OfficeSnapshot,
} from "../domain/officeDashboard";
import { StatusPill } from "./StatusPill";
import { TransactionsPanel } from "./TransactionsPanel";

interface OfficePanelsProps {
  snapshot?: OfficeSnapshot | null;
  context: OfficeContext;
  filters: DashboardFilters;
  loading: boolean;
}

function RequestsPanel({
  id,
  title,
  rows,
  context,
  filters,
  loading,
  direction,
  slotClass = "",
}: {
  id: string;
  title: string;
  rows: OfficeRequest[];
  context: OfficeContext;
  filters: DashboardFilters;
  loading: boolean;
  direction: "incoming" | "outgoing";
  slotClass?: string;
}) {
  return (
    <section className={`panel ${slotClass}`.trim()} aria-labelledby={id}>
      <div className="panel-header">
        <h2 id={id}>{title}</h2>
        <Link to={officeHref("/requests", context, filters, { direction })}>
          View requests
        </Link>
      </div>
      {loading ? (
        <p className="empty-state" aria-busy="true">
          Loading requests…
        </p>
      ) : rows.length === 0 ? (
        <p className="empty-state">No requests in this date range.</p>
      ) : (
        <div className="table-scroll">
          <table className="transactions-table office-table" aria-label={title}>
            <thead>
              <tr>
                <th scope="col">Reference</th>
                <th scope="col" className="col-zone">
                  {direction === "incoming" ? "From" : "To"}
                </th>
                <th scope="col" className="col-date">
                  Submitted
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const counterpart = officeName(
                  direction === "incoming" ? row.fromOfficeId : row.toOfficeId,
                );
                return (
                  <tr key={row.id}>
                    <td>
                      <Link
                        to={officeHref("/requests", context, filters, {
                          direction,
                          q: row.reference,
                        })}
                      >
                        {row.reference}
                      </Link>
                      <span className="cell-detail">
                        {counterpart} · {formatLocalDateTime(row.submittedAt)}
                      </span>
                    </td>
                    <td className="col-zone">{counterpart}</td>
                    <td className="col-date">{formatLocalDateTime(row.submittedAt)}</td>
                    <td>
                      <StatusPill status={row.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function OfficePanels({ snapshot, context, filters, loading }: OfficePanelsProps) {
  const tracksStock = context.role === "zone" || context.branchStockTracking;
  const deliveryHref = (reference: string) =>
    officeHref("/transfers", context, filters, { direction: "incoming", q: reference });

  return (
    <div className="office-layout">
      <div className="dashboard-panels office-panels">
        <aside
          className="panel panel-slot-side"
          aria-labelledby="office-attention-heading"
        >
          <div className="panel-header">
            <h2 id="office-attention-heading">Needs attention</h2>
          </div>
          {loading ? (
            <p className="empty-state" aria-busy="true">
              Loading attention items…
            </p>
          ) : (
            <>
              {tracksStock && (
                <section aria-labelledby="office-low-stock-heading">
                  <h3 id="office-low-stock-heading">Low stock</h3>
                  {snapshot?.attention.lowStock.length ? (
                    <ul className="attention-list">
                      {snapshot.attention.lowStock.map((item) => (
                        <li key={item.id}>
                          <Link
                            className="attention-link"
                            to={officeHref("/inventory", context, filters, {
                              status: "low",
                              item: item.id,
                            })}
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
                  ) : (
                    <p className="empty-state">All items above reorder level.</p>
                  )}
                </section>
              )}
              {context.role === "zone" && (
                <section aria-labelledby="office-pending-branch-heading">
                  <h3 id="office-pending-branch-heading">Pending branch requests</h3>
                  {snapshot?.attention.pending.length ? (
                    <ul className="attention-list">
                      {snapshot.attention.pending.map((request) => (
                        <li key={request.id}>
                          <Link
                            className="attention-link"
                            to={officeHref("/requests", context, filters, {
                              direction: "incoming",
                              status: "pending",
                              q: request.reference,
                            })}
                          >
                            <span>{request.reference}</span>
                            <span className="attention-meta">
                              {officeName(request.fromOfficeId)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="empty-state">No branch requests waiting.</p>
                  )}
                </section>
              )}
              <section aria-labelledby="office-overdue-deliveries-heading">
                <h3 id="office-overdue-deliveries-heading">
                  Overdue incoming deliveries
                </h3>
                {snapshot?.attention.overdue.length ? (
                  <ul className="attention-list">
                    {snapshot.attention.overdue.map((delivery) => (
                      <li key={delivery.id}>
                        <Link
                          className="attention-link"
                          to={deliveryHref(delivery.reference)}
                        >
                          <span>{delivery.reference}</span>
                          <span className="attention-meta">Overdue</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty-state">No overdue incoming deliveries.</p>
                )}
              </section>
            </>
          )}
        </aside>

        <RequestsPanel
          id="office-primary-requests-heading"
          title={
            context.role === "zone" ? "Recent branch requests" : "My recent requests"
          }
          rows={snapshot?.recentRequests ?? []}
          context={context}
          filters={filters}
          loading={loading}
          direction={context.role === "zone" ? "incoming" : "outgoing"}
          slotClass="panel-slot-main"
        />
      </div>

      <div className="office-secondary-grid">
        {context.role === "zone" && (
          <RequestsPanel
            id="office-replenishment-requests-heading"
            title="My replenishment requests"
            rows={snapshot?.replenishmentRequests ?? []}
            context={context}
            filters={filters}
            loading={loading}
            direction="outgoing"
          />
        )}
        <section className="panel" aria-labelledby="office-deliveries-heading">
          <div className="panel-header">
            <h2 id="office-deliveries-heading">Incoming deliveries</h2>
            <Link
              to={officeHref("/transfers", context, filters, { direction: "incoming" })}
            >
              View deliveries
            </Link>
          </div>
          {loading ? (
            <p className="empty-state" aria-busy="true">
              Loading deliveries…
            </p>
          ) : !snapshot?.incomingDeliveries.length ? (
            <p className="empty-state">No incoming deliveries.</p>
          ) : (
            <div className="table-scroll">
              <table
                className="transactions-table office-table"
                aria-label="Incoming deliveries"
              >
                <thead>
                  <tr>
                    <th scope="col">Reference</th>
                    <th scope="col" className="col-zone">
                      From
                    </th>
                    <th scope="col">Expected / status</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.incomingDeliveries.map((delivery) => (
                    <tr key={delivery.id}>
                      <td>
                        <Link to={deliveryHref(delivery.reference)}>
                          {delivery.reference}
                        </Link>
                        <span className="cell-detail">
                          {officeName(delivery.fromOfficeId)}
                        </span>
                      </td>
                      <td className="col-zone">{officeName(delivery.fromOfficeId)}</td>
                      <td>
                        {delivery.expectedDeliveryAt
                          ? formatLocalDateTime(delivery.expectedDeliveryAt)
                          : "Not scheduled"}
                        <span className="delivery-status">
                          <StatusPill status={delivery.status} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        {tracksStock && (
          <TransactionsPanel
            rows={snapshot?.recentTransactions ?? []}
            filters={filters}
            loading={loading}
            ledgerLink={officeHref("/ledger", context, filters)}
            itemLink={(item) => officeHref("/ledger", context, filters, { item })}
          />
        )}
      </div>
    </div>
  );
}
