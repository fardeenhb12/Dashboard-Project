import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { StatusPill } from "../components/StatusPill";
import { OFFICES, officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";

function fallbackOffice(): string {
  return OFFICES.find((office) => office.role === "zone")?.id ?? "zone-north";
}

export function TransfersListPage() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const officeId = context?.officeId ?? fallbackOffice();
  const actor = currentActor(officeId);
  const [store] = useState(() => createRequestStore());

  const transfers = store
    .listVisibleRequests(actor)
    .filter((request) => request.dispatchedAt !== null)
    .sort((left, right) =>
      (right.dispatchedAt ?? "").localeCompare(left.dispatchedAt ?? ""),
    );

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Transfers</h1>
          <p>
            {officeName(officeId)} · dispatched requests · {transfers.length} visible
          </p>
        </div>
      </header>

      <section className="panel">
        {transfers.length === 0 ? (
          <p className="empty-state">No transfers visible to this office yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="transactions-table" aria-label="Transfers">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Route</th>
                  <th scope="col">Dispatched</th>
                  <th scope="col" className="num">
                    Received / sent
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {transfers.map((request) => {
                  const sent = request.lines.reduce(
                    (sum, line) => sum + line.dispatchedQuantity,
                    0,
                  );
                  const received = request.lines.reduce(
                    (sum, line) => sum + line.receivedQuantity,
                    0,
                  );
                  return (
                    <tr key={request.id}>
                      <td>{request.reference}</td>
                      <td>
                        {officeName(request.fromOfficeId)} →{" "}
                        {officeName(request.toOfficeId)}
                      </td>
                      <td>{request.dispatchedAt?.slice(0, 10)}</td>
                      <td className="num">
                        {received} / {sent}
                      </td>
                      <td>
                        <StatusPill status={request.status} />
                      </td>
                      <td>
                        <Link
                          to={`/receipts/${request.id}?role=${
                            request.kind === "replenishment" ? "zone" : "branch"
                          }&office=${request.fromOfficeId}`}
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
