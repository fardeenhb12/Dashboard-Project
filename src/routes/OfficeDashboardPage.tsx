import { useEffect, useMemo, useState } from "react";
import {
  completeCustomRange,
  filtersToQuery,
  parseFilters,
  type DashboardFilters,
} from "../app/dashboardFilters";
import { formatLocalTime } from "../app/format";
import { navigate, useLocation } from "../app/location";
import {
  officeDashboardHref,
  officeIndicatorHref,
  officeIndicatorLabel,
  stockTrackingFromParams,
} from "../app/officeView";
import { FilterBar } from "../components/FilterBar";
import { IndicatorGrid } from "../components/IndicatorGrid";
import { OfficePanels } from "../components/OfficePanels";
import { createMockOfficeRepository } from "../data/officeRepository";
import { officeName, OFFICES, resolveOfficeContext } from "../data/offices";
import { MINUTE_MS } from "../data/time";
import {
  REQUEST_INDICATORS,
  STOCK_INDICATORS,
  type OfficeDashboardRepository,
  type OfficeRole,
  type OfficeSnapshot,
} from "../domain/officeDashboard";

export interface OfficeDashboardPageProps {
  role: OfficeRole;
  repository?: OfficeDashboardRepository;
  now?: () => Date;
}

interface LoadState {
  requestKey: string;
  viewKey: string;
  snapshot: OfficeSnapshot | null;
  error: string | null;
}
const currentNow = () => new Date();

export function OfficeDashboardPage({
  role,
  repository: providedRepository,
  now = currentNow,
}: OfficeDashboardPageProps) {
  const repository = useMemo(
    () => providedRepository ?? createMockOfficeRepository(),
    [providedRepository],
  );
  const { search } = useLocation();
  const context = useMemo(() => {
    const params = new URLSearchParams(search);
    return resolveOfficeContext(
      role,
      params.get("office"),
      stockTrackingFromParams(params),
    );
  }, [role, search]);
  const filters = useMemo(() => parseFilters(search), [search]);
  const viewKey = officeDashboardHref(context, filters);
  const [attempt, setAttempt] = useState(0);
  const [manualKey, setManualKey] = useState("");
  const [loadState, setLoadState] = useState<LoadState | null>(null);
  const requestKey = `${viewKey}#${attempt}`;

  useEffect(() => {
    let cancelled = false;
    const query = { ...filtersToQuery(filters, now()), ...context };
    repository.getSnapshot(query).then(
      (snapshot) => {
        if (!cancelled) setLoadState({ requestKey, viewKey, snapshot, error: null });
      },
      () => {
        if (!cancelled)
          setLoadState((previous) => ({
            requestKey,
            viewKey,
            snapshot: previous?.viewKey === viewKey ? previous.snapshot : null,
            error: "Could not load the dashboard.",
          }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repository, filters, context, now, requestKey, viewKey]);

  useEffect(() => {
    const onFocus = () => setAttempt((value) => value + 1);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  function refresh() {
    setManualKey(`${viewKey}#${attempt + 1}`);
    setAttempt((value) => value + 1);
  }
  function changeFilters(next: DashboardFilters) {
    navigate(officeDashboardHref(context, completeCustomRange(next, now())), {
      replace: true,
    });
  }

  const loading = loadState?.requestKey !== requestKey;
  const snapshot = loadState?.viewKey === viewKey ? loadState.snapshot : null;
  const error = loadState?.requestKey === requestKey ? loadState.error : null;
  const partialError = snapshot?.indicators.some((indicator) => "error" in indicator);
  const announcement =
    error ??
    (!loading && snapshot
      ? partialError
        ? "Some dashboard indicators could not load. Try again."
        : manualKey === requestKey
          ? "Dashboard refreshed"
          : ""
      : "");
  const tracksStock = role === "zone" || context.branchStockTracking;
  const ids = [...(tracksStock ? STOCK_INDICATORS : []), ...REQUEST_INDICATORS];
  const presentations = Object.fromEntries(
    ids.map((id) => [
      id,
      {
        label: officeIndicatorLabel(id, context),
        href: officeIndicatorHref(id, context, filters),
        scopeLabel: officeName(context.officeId),
        ...(id === "outstandingDeliveries"
          ? { emptyCopy: "No overdue incoming deliveries" }
          : {}),
      },
    ]),
  );
  const parentId = OFFICES.find((office) => office.id === context.officeId)!.parentId;

  const stale =
    snapshot && now().getTime() - Date.parse(snapshot.generatedAt) > 15 * MINUTE_MS;
  const updatedAt = snapshot ? formatLocalTime(snapshot.generatedAt) : "";
  const manualRefreshed = !loading && snapshot && manualKey === requestKey;

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>{role === "zone" ? "Zone" : "Branch"} dashboard</h1>
          <p className="office-description">
            {officeName(context.officeId)} · Requests go to {officeName(parentId)}
          </p>
        </div>
        <div className="dashboard-controls">
          <FilterBar
            filters={filters}
            onChange={changeFilters}
            onRefresh={refresh}
            hideZone
          />
          {stale && <p className="refresh-meta">Updated {updatedAt}</p>}
          {!stale && manualRefreshed && (
            <p className="refresh-meta">Refreshed {updatedAt}</p>
          )}
        </div>
      </header>
      <div className="office-options">
        <p className="empty-state">
          Date range applies to recent requests and transactions only.
        </p>
        {role === "branch" && (
          <label className="stock-toggle">
            <input
              type="checkbox"
              checked={context.branchStockTracking}
              onChange={(event) =>
                navigate(
                  officeDashboardHref(
                    { ...context, branchStockTracking: event.target.checked },
                    filters,
                  ),
                )
              }
            />{" "}
            Track branch stock (demo)
          </label>
        )}
      </div>
      <p role="status" aria-live="polite" className="visually-hidden">
        {announcement}
      </p>
      {error && (
        <div className="error-banner">
          <div>
            <p>{error}</p>
            {snapshot && (
              <span className="error-stale-note">
                Showing last loaded data from {updatedAt}.
              </span>
            )}
          </div>
          <button type="button" className="btn" onClick={refresh}>
            Retry
          </button>
        </div>
      )}
      {(snapshot || loading) && (
        <>
          <IndicatorGrid
            indicators={snapshot?.indicators}
            filters={filters}
            loading={loading}
            onRetry={refresh}
            skeletonCount={ids.length}
            presentations={presentations}
          />
          <OfficePanels
            snapshot={snapshot}
            context={context}
            filters={filters}
            loading={loading && !snapshot}
          />
        </>
      )}
    </main>
  );
}
