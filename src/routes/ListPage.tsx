import { Link } from "../app/Link";
import { filtersToSearch, isDefaultFilters, parseFilters } from "../app/dashboardFilters";
import { filteredRangeLabel } from "../app/dashboardView";
import { LIST_ROUTES, type DashboardRoute } from "../app/listRoutes";
import { useLocation } from "../app/location";
import { zoneLabel } from "../data/zones";
import { contextFromLocation, officeDashboardHref } from "../app/officeView";
import { officeName } from "../data/offices";

export interface ListPageProps {
  route: DashboardRoute;
}

export function ListPage({ route }: ListPageProps) {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const filters = parseFilters(search);
  const status = params.get("status");
  const query = params.get("q");
  const meta = LIST_ROUTES[route];
  const context = contextFromLocation(route, search);
  const backHref = context
    ? officeDashboardHref(context, filters)
    : isDefaultFilters(filters)
      ? "/"
      : `/${filtersToSearch(filters)}`;

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>{meta.title}</h1>
          <p>
            {context
              ? "Office-scoped demo drill. Full list screens are not implemented yet."
              : meta.description}
          </p>
        </div>
        <Link className="btn" to={backHref}>
          Back to dashboard
        </Link>
      </header>

      <section className="panel">
        <p>
          Active view: {context ? officeName(context.officeId) : zoneLabel(filters.zone)}{" "}
          · {filteredRangeLabel(filters)}
          {status ? ` · Status: ${status}` : ""}
          {query ? ` · Reference: ${query}` : ""}
          {params.get("direction") ? ` · Direction: ${params.get("direction")}` : ""}
          {params.get("item") ? ` · Item: ${params.get("item")}` : ""}
        </p>
        {context?.role === "branch" &&
          !context.branchStockTracking &&
          (route === "/inventory" || route === "/ledger") && (
            <p className="empty-state">
              Branch stock tracking is off. No branch balances are shown.
            </p>
          )}
        {route === "/requests" && (
          <p>
            <Link className="btn" to="/requests/new">
              New branch request
            </Link>{" "}
            <Link className="btn" to="/approvals">
              Approval queue
            </Link>{" "}
            <Link className="btn" to="/approvals?role=admin">
              Admin queue
            </Link>
            <br />
            <Link className="btn" to="/requests/new?kind=replenishment&role=zone&office=zone-north">
              New replenishment
            </Link>{" "}
            <Link className="btn" to="/notifications?role=zone&office=zone-north">
              Notices
            </Link>
          </p>
        )}
        <p className="empty-state">Nothing to show for this view yet.</p>
      </section>
    </main>
  );
}
