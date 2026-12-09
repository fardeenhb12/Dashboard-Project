import { parseFilters } from "../app/dashboardFilters";
import { navigate, useLocation } from "../app/location";
import { contextFromLocation, officeDashboardHref } from "../app/officeView";
import { OFFICES, resolveOfficeContext } from "../data/offices";
import type { OfficeRole } from "../domain/officeDashboard";

export function DemoNavigation() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const role = context?.role ?? "admin";
  const filters = parseFilters(search);

  function changeRole(next: string) {
    if (next === "admin") {
      navigate("/");
      return;
    }
    const currentOffice = OFFICES.find((office) => office.id === context?.officeId);
    const officeId =
      next === "zone"
        ? currentOffice?.parentId
        : OFFICES.find(
            (office) => office.role === "branch" && office.parentId === context?.officeId,
          )?.id;
    navigate(
      officeDashboardHref(resolveOfficeContext(next as OfficeRole, officeId), filters),
    );
  }

  return (
    <nav className="page-shell demo-navigation" aria-label="Demo navigation">
      <div className="filter-field">
        <label htmlFor="demo-view">Demo view</label>
        <select
          id="demo-view"
          value={role}
          onChange={(event) => changeRole(event.target.value)}
        >
          <option value="admin">Admin</option>
          <option value="zone">Zone</option>
          <option value="branch">Branch</option>
        </select>
      </div>
      {context && (
        <div className="filter-field">
          <label htmlFor="demo-office">Office</label>
          <select
            id="demo-office"
            value={context.officeId}
            onChange={(event) =>
              navigate(
                officeDashboardHref(
                  { ...context, officeId: event.target.value },
                  filters,
                ),
              )
            }
          >
            {OFFICES.filter((office) => office.role === role).map((office) => (
              <option key={office.id} value={office.id}>
                {office.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <p className="empty-state">Synthetic data · not access control</p>
    </nav>
  );
}
