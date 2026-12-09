import { Link } from "../app/Link";
import type { DashboardFilters } from "../app/dashboardFilters";
import { ledgerHref } from "../app/dashboardView";
import { zoneName } from "../data/zones";
import type { TransactionRow } from "../domain/dashboard";

export interface TransactionsPanelProps {
  rows: TransactionRow[];
  filters: DashboardFilters;
}

function formatOccurredAt(iso: string): string {
  return iso.slice(0, 16).replace("T", " ");
}

export function TransactionsPanel({ rows, filters }: TransactionsPanelProps) {
  return (
    <section className="panel panel-slot-main" aria-labelledby="transactions-heading">
      <div className="panel-header">
        <h2 id="transactions-heading">Recent transactions</h2>
        <Link to={ledgerHref(filters)}>View ledger</Link>
      </div>

      {rows.length === 0 ? (
        <p className="empty-state">No movements yet.</p>
      ) : (
        <div className="table-scroll">
          <table className="transactions-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Item</th>
                <th scope="col">Zone</th>
                <th scope="col">Quantity</th>
                <th scope="col">Direction</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{formatOccurredAt(row.occurredAt)}</td>
                  <td>{row.itemName}</td>
                  <td>{zoneName(row.zoneId)}</td>
                  <td>{row.quantity}</td>
                  <td>{row.direction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
