import { useState } from "react";
import type { DashboardFilters } from "../app/dashboardFilters";
import type { IndicatorId, IndicatorResult } from "../domain/dashboard";
import { IndicatorCard, type IndicatorPresentation } from "./IndicatorCard";

export interface IndicatorGridProps {
  indicators?: IndicatorResult[];
  filters: DashboardFilters;
  loading: boolean;
  onRetry: () => void;
  skeletonCount?: number;
  presentations?: Partial<Record<IndicatorId, IndicatorPresentation>>;
}

const SKELETON_COUNT = 7;

export function IndicatorGrid({
  indicators,
  filters,
  loading,
  onRetry,
  skeletonCount = SKELETON_COUNT,
  presentations,
}: IndicatorGridProps) {
  const [collapsed, setCollapsed] = useState(false);
  const count = loading && !indicators ? skeletonCount : (indicators?.length ?? 0);

  return (
    <section className="stat-strip" aria-labelledby="key-indicators-heading">
      <div className="stat-strip-head">
        <h2 id="key-indicators-heading" className="stat-strip-title">
          Key indicators
        </h2>
        <button
          type="button"
          className="stat-strip-toggle"
          aria-expanded={!collapsed}
          aria-controls={!collapsed ? "key-indicators-grid" : undefined}
          onClick={() => setCollapsed((prev) => !prev)}
        >
          <span>{collapsed ? "Expand" : "Collapse"}</span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ transform: collapsed ? "rotate(-90deg)" : undefined }}
          >
            <path d="M3.5 5.25 7 8.75l3.5-3.5" />
          </svg>
        </button>
      </div>

      {!collapsed &&
        (loading && !indicators ? (
          <ul
            id="key-indicators-grid"
            className="indicator-grid"
            data-count={count}
            aria-label="Key indicators"
            aria-busy="true"
          >
            {Array.from({ length: skeletonCount }, (_, index) => (
              <li
                key={index}
                className="indicator-card indicator-card-skeleton"
                aria-hidden="true"
              />
            ))}
          </ul>
        ) : (
          <ul
            id="key-indicators-grid"
            className="indicator-grid"
            data-count={count}
            aria-label="Key indicators"
          >
            {(indicators ?? []).map((result) => (
              <li key={result.id}>
                <IndicatorCard
                  id={result.id}
                  result={result}
                  filters={filters}
                  onRetry={onRetry}
                  presentation={presentations?.[result.id]}
                />
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
