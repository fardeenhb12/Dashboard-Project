import { useMemo } from "react";
import { Link } from "../app/Link";
import { formatLocalDateTime } from "../app/format";
import type { DashboardFilters } from "../app/dashboardFilters";
import { ledgerHref, ledgerItemHref } from "../app/dashboardView";
import { zoneName } from "../data/zones";
import type { TransactionRow } from "../domain/dashboard";

export interface TransactionsPanelProps {
  rows: TransactionRow[];
  filters: DashboardFilters;
  loading?: boolean;
  ledgerLink?: string;
  itemLink?: (itemId: string) => string;
}

const MAX_ROWS = 10;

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
  ledgerLink = ledgerHref(filters),
  itemLink = (id) => ledgerItemHref(filters, id),
}: TransactionsPanelProps) {
  const visibleRows = useMemo(() => newestFirst(rows), [rows]);

  return (
    <section className="panel panel-slot-main" aria-labelledby="transactions-heading">
      <div className="panel-header">
        <h2 id="transactions-heading">Recent transactions</h2>
        {!loading && rows.length > 0 && <Link to={ledgerLink}>View ledger</Link>}
      </div>

      {loading ? (
        <div className="table-scroll" aria-busy="true">
          <p className="empty-state">Loading movements…</p>
        </div>
      ) : rows.length === 0 ? (
        <p className="empty-state">
          No movements yet. <Link to={ledgerLink}>Open the ledger</Link>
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
                <th scope="col" className="col-quantity num">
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
                  <td className="col-date">{formatLocalDateTime(row.occurredAt)}</td>
                  <td className="col-item">
                    <Link to={itemLink(row.itemId)}>{row.itemName}</Link>
                    <span className="cell-detail">
                      {zoneName(row.zoneId)} · {formatLocalDateTime(row.occurredAt)}
                    </span>
                  </td>
                  <td className="col-zone">{zoneName(row.zoneId)}</td>
                  <td className="col-quantity num">
                    <span className={`qty qty-${row.direction}`}>
                      {row.direction === "in" ? "+" : row.direction === "out" ? "−" : "±"}
                      {row.quantity}
                    </span>
                    <span className="cell-detail">{row.direction}</span>
                  </td>
                  <td className="col-direction">
                    <span className={`direction-pill direction-pill-${row.direction}`}>
                      {row.direction}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
