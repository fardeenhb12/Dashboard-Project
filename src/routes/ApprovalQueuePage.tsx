import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { useLocation } from "../app/location";
import { contextFromLocation } from "../app/officeView";
import { OFFICES, officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";
import { StatusPill } from "../components/StatusPill";
import { canPerform } from "../domain/access";
import type { StockRequest } from "../domain/request";

function firstZoneId(): string {
  return OFFICES.find((office) => office.role === "zone")?.id ?? "zone-north";
}

export function ApprovalQueuePage() {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  const adminQueue = params.get("role") === "admin";
  const context = contextFromLocation(pathname, search);
  const officeId = adminQueue
    ? "admin"
    : context?.role === "zone"
      ? context.officeId
      : firstZoneId();
  const actor = currentActor(officeId);
  const [store] = useState(() => createRequestStore());
  const allowed = canPerform(actor.role, "startReview");

  const queue = store
    .listVisibleRequests(actor)
    .filter(
      (request) =>
        request.toOfficeId === actor.officeId &&
        request.kind === (adminQueue ? "replenishment" : "branch") &&
        (request.status === "Submitted" || request.status === "Under Review"),
    )
    .sort((left, right) => {
      const byTime = (left.submittedAt ?? "").localeCompare(right.submittedAt ?? "");
      return byTime !== 0 ? byTime : left.reference.localeCompare(right.reference);
    });

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Approval queue</h1>
          <p>
            {officeName(officeId)} · incoming{" "}
            {adminQueue ? "replenishment" : "branch"} requests · synthetic data
          </p>
        </div>
        <Link className="btn" to="/requests">
          Back to requests
        </Link>
      </header>

      <section className="panel">
        {!allowed && (
          <p className="empty-state">
            Only a deciding role for this office can review requests. Pick one in the
            Demo actor selector.
          </p>
        )}
        {allowed && queue.length === 0 && (
          <p className="empty-state">No requests waiting for a decision.</p>
        )}
        {allowed && queue.length > 0 && (
          <div className="table-scroll">
            <table className="transactions-table" aria-label="Incoming requests">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">From</th>
                  <th scope="col">Submitted</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((request: StockRequest) => (
                  <tr key={request.id}>
                    <td>{request.reference}</td>
                    <td>{officeName(request.fromOfficeId)}</td>
                    <td>{request.submittedAt?.slice(0, 10)}</td>
                    <td><StatusPill status={request.status} /></td>
                    <td>
                      <Link className="btn btn-primary" to={`/approvals/${request.id}`}>
                        Review
                      </Link>
                    </td>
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
