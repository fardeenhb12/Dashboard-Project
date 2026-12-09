import { Link } from "../app/Link";
import type { DashboardFilters } from "../app/dashboardFilters";
import { INDICATOR_LABELS, indicatorHref } from "../app/dashboardView";
import type { IndicatorResult } from "../domain/dashboard";

export interface IndicatorGridProps {
  indicators?: IndicatorResult[];
  filters: DashboardFilters;
  loading: boolean;
}

const SKELETON_COUNT = 7;

export function IndicatorGrid({ indicators, filters, loading }: IndicatorGridProps) {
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
          <Link className="indicator-card" to={indicatorHref(result.id, filters)}>
            <span className="indicator-label">{INDICATOR_LABELS[result.id]}</span>
            <span className="indicator-value">
              {"error" in result ? "—" : result.value}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
