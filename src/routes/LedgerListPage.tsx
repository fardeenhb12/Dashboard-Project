import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { itemLabel } from "../data/itemCatalog";
import { officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";
import { officeLevelForRole } from "../domain/access";

const KIND_LABEL: Record<string, string> = {
  reserve: "Reserve",
  release: "Release",
  dispatch: "Dispatch",
  receipt: "Receipt",
  adjustment: "Adjustment",
  purchase: "Purchase",
};

export function LedgerListPage() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const officeId =
    new URLSearchParams(search).get("role") === "admin"
      ? "admin"
      : (context?.officeId ?? "admin");
  const actor = currentActor(officeId);
  const [store] = useState(() => createRequestStore());

  const level = officeLevelForRole(actor.role);
  const all = level === "all" || level === "admin";
  const entries = store
    .getSnapshot()
    .ledger.filter((entry) => all || entry.officeId === actor.officeId)
    .sort((left, right) => right.at.localeCompare(left.at));
  const references = new Map(
    store.listRequests().map((request) => [request.id, request.reference]),
  );

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Stock ledger</h1>
          <p>
            {officeName(officeId)} · append-only · {entries.length} rows
          </p>
        </div>
      </header>

      <section className="panel">
        {entries.length === 0 ? (
          <p className="empty-state">No stock movements recorded for this office yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="transactions-table" aria-label="Stock ledger">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Item</th>
                  <th scope="col">Movement</th>
                  <th scope="col" className="num">
                    Quantity
                  </th>
                  <th scope="col" className="num">
                    Balance
                  </th>
                  <th scope="col">Office</th>
                  <th scope="col">Request</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.at.slice(0, 16).replace("T", " ")}</td>
                    <td>{itemLabel(entry.itemId)}</td>
                    <td>{KIND_LABEL[entry.kind] ?? entry.kind}</td>
                    <td className="num">{entry.quantity}</td>
                    <td className="num">
                      {entry.before !== undefined && entry.after !== undefined
                        ? `${entry.before} → ${entry.after}`
                        : "—"}
                    </td>
                    <td>{officeName(entry.officeId)}</td>
                    <td>
                      {entry.requestId === "" ? (
                        "—"
                      ) : (
                        references.get(entry.requestId) || (
                          <Link
                            to={`/approvals/${entry.requestId}?role=zone&office=${entry.officeId}`}
                          >
                            Draft
                          </Link>
                        )
                      )}
                    </td>
                    <td>{entry.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
