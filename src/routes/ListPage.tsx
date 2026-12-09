import { Link } from "../app/Link";
import { filtersToSearch, isDefaultFilters, parseFilters } from "../app/dashboardFilters";
import { filteredRangeLabel } from "../app/dashboardView";
import { LIST_ROUTES, type DashboardRoute } from "../app/listRoutes";
import { useLocation } from "../app/location";
import { zoneLabel } from "../data/zones";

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
  const backHref = isDefaultFilters(filters) ? "/" : `/${filtersToSearch(filters)}`;

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>{meta.title}</h1>
          <p>{meta.description}</p>
        </div>
        <Link className="btn" to={backHref}>
          Back to dashboard
        </Link>
      </header>

      <section className="panel">
        <p>
          Active view: {zoneLabel(filters.zone)} · {filteredRangeLabel(filters)}
          {status ? ` · Status: ${status}` : ""}
          {query ? ` · Reference: ${query}` : ""}
        </p>
        <p className="empty-state">Nothing to show for this view yet.</p>
      </section>
    </main>
  );
}
