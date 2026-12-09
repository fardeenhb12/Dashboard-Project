import { Link } from "../app/Link";
import type { DashboardFilters } from "../app/dashboardFilters";
import { ledgerHref, ledgerItemHref } from "../app/dashboardView";
import { zoneName } from "../data/zones";
import type { TransactionRow } from "../domain/dashboard";

export interface TransactionsPanelProps {
  rows: TransactionRow[];
  filters: DashboardFilters;
  loading?: boolean;
}

const MAX_ROWS = 10;

function formatOccurredAt(iso: string): string {
  return iso.slice(0, 16).replace("T", " ");
}

function newestFirst(rows: TransactionRow[]): TransactionRow[] {
  return [...rows]
    .sort(
      (a, b) =>
        Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || a.id.localeCompare(b.id),
    )
    .slice(0, MAX_ROWS);
}

export function TransactionsPanel({
  rows,
  filters,
  loading = false,
}: TransactionsPanelProps) {
  const visibleRows = newestFirst(rows);

  return (
    <section className="panel panel-slot-main" aria-labelledby="transactions-heading">
      <div className="panel-header">
        <h2 id="transactions-heading">Recent transactions</h2>
        {!loading && rows.length > 0 && <Link to={ledgerHref(filters)}>View ledger</Link>}
      </div>

      {loading ? (
        <div className="table-scroll" aria-busy="true">
          <p className="empty-state">Loading movements…</p>
        </div>
      ) : rows.length === 0 ? (
        <p className="empty-state">
          No movements yet. <Link to={ledgerHref(filters)}>Open the ledger</Link>
        </p>
      ) : (
        <div className="table-scroll">
          <table className="transactions-table">
            <thead>
              <tr>
                <th scope="col" className="col-date">
                  Date
                </th>
                <th scope="col" className="col-item">
                  Item
                </th>
                <th scope="col" className="col-zone">
                  Zone
                </th>
                <th scope="col" className="col-quantity">
                  Quantity
                </th>
                <th scope="col" className="col-direction">
                  Direction
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id}>
                  <td className="col-date">{formatOccurredAt(row.occurredAt)}</td>
                  <td className="col-item">
                    <Link to={ledgerItemHref(filters, row.itemId)}>{row.itemName}</Link>
                    <span className="cell-detail">{zoneName(row.zoneId)}</span>
                  </td>
                  <td className="col-zone">{zoneName(row.zoneId)}</td>
                  <td className="col-quantity">
                    {row.quantity}
                    <span className="cell-detail">{row.direction}</span>
                  </td>
                  <td className="col-direction">{row.direction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
