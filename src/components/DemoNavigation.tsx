import { useEffect, useReducer, useState } from "react";
import { filtersToQuery, isDefaultFilters, parseFilters } from "../app/dashboardFilters";
import { currentActor, resetDemoData, setCurrentActorId } from "../app/demoSession";
import { navigate, useLocation } from "../app/location";
import { contextFromLocation, officeDashboardHref } from "../app/officeView";
import { actorsForOffice, roleLabel } from "../data/actors";
import { OFFICES, resolveOfficeContext } from "../data/offices";
import type { OfficeRole } from "../domain/officeDashboard";

export function DemoNavigation() {
  const { pathname, search } = useLocation();
  const context = contextFromLocation(pathname, search);
  const role = context?.role ?? "admin";
  const officeId = context?.officeId ?? "admin";
  const filters = parseFilters(search);
  const actor = currentActor(officeId);
  const actors = actorsForOffice(officeId);
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (!restored) return;
    const timer = window.setTimeout(() => setRestored(false), 2500);
    return () => window.clearTimeout(timer);
  }, [restored]);

  function changeRole(next: string) {
    if (next === "admin") {
      const query = isDefaultFilters(filters) ? "" : `?${filtersToQuery(filters)}`;
      navigate(`/${query}`);
      return;
    }
    const currentOffice = OFFICES.find((office) => office.id === context?.officeId);
    const nextOfficeId =
      next === "zone"
        ? currentOffice?.parentId
        : OFFICES.find(
            (office) => office.role === "branch" && office.parentId === context?.officeId,
          )?.id;
    navigate(
      officeDashboardHref(
        resolveOfficeContext(next as OfficeRole, nextOfficeId),
        filters,
      ),
    );
  }

  return (
    <nav className="page-shell demo-bar" aria-label="Demo navigation">
      <div className="demo-controls">
        <div className="filter-field demo-field">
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
          <div className="filter-field demo-field">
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
        <div className="filter-field demo-field demo-field-actor">
          <label htmlFor="demo-actor">Demo actor</label>
          <select
            id="demo-actor"
            value={actor.id}
            onChange={(event) => {
              setCurrentActorId(event.target.value);
              rerender();
            }}
          >
            {actors.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} · {roleLabel(candidate.role)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="demo-actions">
        <p className="empty-state">Demo view · Synthetic data · not access control</p>
        <span className="demo-restored-region" aria-live="polite">
          {restored ? <span className="demo-restored">Demo restored</span> : null}
        </span>
        <button
          type="button"
          className="btn demo-reset-btn"
          onClick={() => {
            resetDemoData();
            setRestored(true);
            rerender();
          }}
        >
          Reset demo data
        </button>
      </div>
    </nav>
  );
}
