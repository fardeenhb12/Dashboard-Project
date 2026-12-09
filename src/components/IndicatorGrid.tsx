import type { DashboardFilters } from "../app/dashboardFilters";
import type { IndicatorResult } from "../domain/dashboard";
import { IndicatorCard } from "./IndicatorCard";

export interface IndicatorGridProps {
  indicators?: IndicatorResult[];
  filters: DashboardFilters;
  loading: boolean;
  onRetry: () => void;
}

const SKELETON_COUNT = 7;

export function IndicatorGrid({
  indicators,
  filters,
  loading,
  onRetry,
}: IndicatorGridProps) {
  if (loading && !indicators) {
    return (
      <ul className="indicator-grid" aria-label="Key indicators" aria-busy="true">
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <li
            key={index}
            className="indicator-card indicator-card-skeleton"
            aria-hidden="true"
          />
        ))}
      </ul>
    );
  }

  return (
    <ul className="indicator-grid" aria-label="Key indicators">
      {(indicators ?? []).map((result) => (
        <li key={result.id}>
          <IndicatorCard
            id={result.id}
            result={result}
            filters={filters}
            onRetry={onRetry}
          />
        </li>
      ))}
    </ul>
  );
}
