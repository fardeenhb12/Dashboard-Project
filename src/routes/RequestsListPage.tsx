import { useState } from "react";
import { currentActor } from "../app/demoSession";
import { Link } from "../app/Link";
import { useLocation } from "../app/location";
import { parseFilters } from "../app/dashboardFilters";
import { contextFromLocation, officeDashboardHref, officeHref } from "../app/officeView";
import { StatusPill } from "../components/StatusPill";
import { OFFICES, officeName } from "../data/offices";
import { createRequestStore } from "../data/requestStore";

function fallbackOffice(): string {
  return OFFICES.find((office) => office.role === "branch")?.id ?? "branch-north-1";
}

export function RequestsListPage() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const officeId = context?.officeId ?? fallbackOffice();
  const actor = currentActor(officeId);
  const [store] = useState(() => createRequestStore());

  const params = new URLSearchParams(search);
  const direction = params.get("direction") ?? "incoming";
  const statusFilter = params.get("status");
  const requests = store
    .listVisibleRequests(actor)
    .filter((request) => {
      if (!statusFilter) return true;
      if (statusFilter === "pending") {
        return request.status === "Submitted" || request.status === "Under Review";
      }
      if (statusFilter === "approved") {
        return request.status === "Approved" || request.status === "Partially Approved";
      }
      return request.status.toLowerCase() === statusFilter.toLowerCase();
    })
    .sort((left, right) =>
      (right.submittedAt ?? right.createdAt).localeCompare(
        left.submittedAt ?? left.createdAt,
      ),
    );

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Requests</h1>
          <p className="office-description">
            {officeName(officeId)} · {direction} · {requests.length} visible
          </p>
          {statusFilter && (
            <p className="office-description">
              Filtered by status: <strong>{statusFilter}</strong>{" "}
              <Link
                to={
                  context
                    ? officeHref("/requests", context, parseFilters(search), {
                        direction,
                      })
                    : "/requests"
                }
              >
                Clear status
              </Link>
            </p>
          )}
        </div>
        <div className="button-row">
          <Link
            className="btn btn-primary"
            to={`/requests/new?role=${context?.role ?? "branch"}&office=${officeId}`}
          >
            New request
          </Link>
          <Link
            className="btn"
            to={context ? officeDashboardHref(context, parseFilters(search)) : "/"}
          >
            Back to dashboard
          </Link>
        </div>
      </header>

      <section className="panel">
        {requests.length === 0 ? (
          <p className="empty-state">No requests visible to this office yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="transactions-table" aria-label="Requests">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Route</th>
                  <th scope="col">Submitted</th>
                  <th scope="col">Status</th>
                  <th scope="col">Open</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>{request.reference || "Draft"}</td>
                    <td>{request.kind === "branch" ? "Branch" : "Replenishment"}</td>
                    <td>
                      {officeName(request.fromOfficeId)} →{" "}
                      {officeName(request.toOfficeId)}
                    </td>
                    <td>{request.submittedAt?.slice(0, 10) ?? "—"}</td>
                    <td>
                      <StatusPill status={request.status} />
                    </td>
                    <td>
                      <Link
                        to={`/approvals/${request.id}?role=${context?.role ?? "branch"}&office=${officeId}`}
                      >
                        Open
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
