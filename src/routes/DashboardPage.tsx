import { useEffect, useMemo, useState } from "react";
import {
  completeCustomRange,
  filtersToQuery,
  filtersToSearch,
  parseFilters,
  type DashboardFilters,
} from "../app/dashboardFilters";
import { navigate, useLocation } from "../app/location";
import { AttentionRail } from "../components/AttentionRail";
import { FilterBar } from "../components/FilterBar";
import { IndicatorGrid } from "../components/IndicatorGrid";
import { TransactionsPanel } from "../components/TransactionsPanel";
import { createMockDashboardRepository } from "../data/dashboardRepository";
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
            snapshot: prev?.snapshot ?? null,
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
    setAttempt((count) => count + 1);
  }

  const isLoading = loadState?.key !== requestKey;
  const snapshot = loadState?.snapshot ?? null;
  const error = loadState?.key === requestKey ? loadState.error : null;

  return (
    <main className="page-shell">
      <header className="dashboard-header">
        <h1>Admin dashboard</h1>
        <FilterBar
          filters={filters}
          onChange={handleFiltersChange}
          onRefresh={handleRefresh}
        />
      </header>

      {error && (
        <div role="alert" className="error-banner">
          <p>{error}</p>
          <button type="button" className="btn" onClick={handleRefresh}>
            Retry
          </button>
        </div>
      )}

      <IndicatorGrid
        indicators={snapshot?.indicators}
        filters={filters}
        loading={isLoading}
      />

      <div className="dashboard-panels">
        <TransactionsPanel rows={snapshot?.recentTransactions ?? []} filters={filters} />
        <AttentionRail
          lowStock={snapshot?.attention.lowStock ?? []}
          pending={snapshot?.attention.pending ?? []}
          filters={filters}
        />
      </div>
    </main>
  );
}
