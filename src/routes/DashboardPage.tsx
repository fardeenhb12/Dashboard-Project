import { useEffect, useMemo, useState } from "react";
import {
  completeCustomRange,
  filtersToQuery,
  filtersToSearch,
  parseFilters,
  type DashboardFilters,
} from "../app/dashboardFilters";
import { navigate, useLocation } from "../app/location";
import { formatLocalTime } from "../app/format";
import { AttentionRail } from "../components/AttentionRail";
import { FilterBar } from "../components/FilterBar";
import { IndicatorGrid } from "../components/IndicatorGrid";
import { PipelinePanel } from "../components/PipelinePanel";
import { TransactionsPanel } from "../components/TransactionsPanel";
import { createMockDashboardRepository } from "../data/dashboardRepository";
import { MINUTE_MS } from "../data/time";
import type { DashboardRepository, DashboardSnapshot } from "../domain/dashboard";

export interface DashboardPageProps {
  repository?: DashboardRepository;
  now?: () => Date;
}

interface LoadState {
  key: string;
  snapshot: DashboardSnapshot | null;
  error: string | null;
}

function currentNow(): Date {
  return new Date();
}

// Load keys are `<search>#<attempt>`; the search half says which filters the
// data belongs to. Kept data is only ever shown for the filters it came from.
function searchOf(key: string): string {
  return key.slice(0, key.lastIndexOf("#"));
}

export function DashboardPage({
  repository: repositoryProp,
  now = currentNow,
}: DashboardPageProps = {}) {
  const repository = useMemo(
    () => repositoryProp ?? createMockDashboardRepository(),
    [repositoryProp],
  );
  const { search } = useLocation();
  const filters = useMemo(() => parseFilters(search), [search]);
  const [attempt, setAttempt] = useState(0);
  const [manualKey, setManualKey] = useState<string | null>(null);
  const [loadState, setLoadState] = useState<LoadState | null>(null);

  const requestKey = `${search}#${attempt}`;

  useEffect(() => {
    let cancelled = false;
    const query = filtersToQuery(filters, now());

    repository.getSnapshot(query).then(
      (snapshot) => {
        if (!cancelled) {
          setLoadState({ key: requestKey, snapshot, error: null });
        }
      },
      () => {
        if (!cancelled) {
          setLoadState((prev) => ({
            key: requestKey,
            snapshot:
              prev !== null && searchOf(prev.key) === searchOf(requestKey)
                ? prev.snapshot
                : null,
            error: "Could not load the dashboard.",
          }));
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [repository, filters, now, requestKey]);

  useEffect(() => {
    function handleFocus() {
      setAttempt((count) => count + 1);
    }
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  function handleFiltersChange(next: DashboardFilters) {
    const completed = completeCustomRange(next, now());
    navigate(`/${filtersToSearch(completed)}`, { replace: true });
  }

  function handleRefresh() {
    setManualKey(`${search}#${attempt + 1}`);
    setAttempt((count) => count + 1);
  }

  const isLoading = loadState?.key !== requestKey;
  const sameSearch = loadState !== null && searchOf(loadState.key) === search;
  const snapshot = sameSearch ? loadState.snapshot : null;
  const error = loadState?.key === requestKey ? loadState.error : null;
  const partialError = snapshot?.indicators.some((indicator) => "error" in indicator);
  const manualRefreshed = !isLoading && snapshot !== null && manualKey === requestKey;
  // Polite announcements: failures always, partial loads next, manual refresh last.
  const announcement =
    error ??
    (!isLoading && snapshot !== null
      ? partialError
        ? "Some dashboard indicators could not load. Try again."
        : manualKey === requestKey
          ? "Dashboard refreshed"
          : ""
      : "");
  const stale =
    snapshot !== null &&
    now().getTime() - Date.parse(snapshot.generatedAt) > 15 * MINUTE_MS;
  const updatedAt = snapshot ? formatLocalTime(snapshot.generatedAt) : "";

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <div>
          <h1>Admin dashboard</h1>
          <p className="office-description">
            Central warehouse · All zones · Date range applies to recent transactions
          </p>
        </div>
        <div className="dashboard-controls">
          <FilterBar
            filters={filters}
            onChange={handleFiltersChange}
            onRefresh={handleRefresh}
          />
          {stale && <p className="refresh-meta">Updated {updatedAt}</p>}
          {!stale && manualRefreshed && (
            <p className="refresh-meta">Refreshed {updatedAt}</p>
          )}
        </div>
      </header>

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
          <button type="button" className="btn" onClick={handleRefresh}>
            Retry
          </button>
        </div>
      )}

      {(snapshot !== null || isLoading) && (
        <>
          <IndicatorGrid
            indicators={snapshot?.indicators}
            filters={filters}
            loading={isLoading}
            onRetry={handleRefresh}
          />

          <PipelinePanel
            stages={snapshot?.pipeline ?? []}
            filters={filters}
            loading={isLoading && snapshot === null}
          />

          <div className="dashboard-panels">
            <AttentionRail
              lowStock={snapshot?.attention.lowStock ?? []}
              pending={snapshot?.attention.pending ?? []}
              filters={filters}
              loading={isLoading && snapshot === null}
            />
            <TransactionsPanel
              rows={snapshot?.recentTransactions ?? []}
              filters={filters}
              loading={isLoading && snapshot === null}
            />
          </div>
        </>
      )}
    </main>
  );
}
