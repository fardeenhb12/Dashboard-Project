import { Link } from "../app/Link";
import type { DashboardFilters } from "../app/dashboardFilters";
import { INDICATOR_LABELS, indicatorHref } from "../app/dashboardView";
import { zoneLabel } from "../data/zones";
import type { IndicatorId, IndicatorResult } from "../domain/dashboard";

export interface IndicatorCardProps {
  id: IndicatorId;
  result: IndicatorResult;
  filters: DashboardFilters;
  onRetry: () => void;
  presentation?: IndicatorPresentation;
}

export interface IndicatorPresentation {
  label?: string;
  href: string;
  scopeLabel: string;
  emptyCopy?: string;
}

const INDICATOR_UNITS: Record<IndicatorId, { singular: string; plural: string }> = {
  totalItems: { singular: "item", plural: "items" },
  availableStock: { singular: "unit", plural: "units" },
  lowStock: { singular: "item", plural: "items" },
  pendingRequests: { singular: "request", plural: "requests" },
  approvedRequests: { singular: "request", plural: "requests" },
  dispatchedRequests: { singular: "request", plural: "requests" },
  outstandingDeliveries: { singular: "delivery", plural: "deliveries" },
};

function unitLabel(id: IndicatorId, count: number): string {
  const pair = INDICATOR_UNITS[id];
  return count === 1 ? pair.singular : pair.plural;
}

const EMPTY_COPY: Record<IndicatorId, string> = {
  totalItems: "No items in catalog",
  availableStock: "No stock recorded",
  lowStock: "All items above reorder level",
  pendingRequests: "No requests waiting",
  approvedRequests: "Nothing approved awaiting dispatch",
  dispatchedRequests: "No stock in transit",
  outstandingDeliveries: "All deliveries received",
};

// Cards the zone filter scopes (spec §4). Stock cards are central-only.
const ZONE_SCOPED: ReadonlySet<IndicatorId> = new Set([
  "pendingRequests",
  "approvedRequests",
  "dispatchedRequests",
  "outstandingDeliveries",
]);

const STATUS_COPY = {
  ok: null,
  warning: "Needs attention",
  critical: "Urgent",
} as const;

export function IndicatorCard({
  id,
  result,
  filters,
  onRetry,
  presentation,
}: IndicatorCardProps) {
  const label = presentation?.label ?? INDICATOR_LABELS[id];

  if ("error" in result) {
    return (
      <div className="indicator-card indicator-card-error">
        <span className="indicator-label">{label}</span>
        <p className="indicator-message">Could not load {label}. Try again.</p>
        <button type="button" className="btn" onClick={onRetry}>
          Retry
        </button>
      </div>
    );
  }

  const empty = result.value === 0;
  const emptyCopy = presentation?.emptyCopy ?? EMPTY_COPY[id];
  const copy = empty ? emptyCopy : String(result.value);
  const unit = unitLabel(id, result.value);
  const status = STATUS_COPY[result.status];
  const zoneNote = presentation
    ? `, ${presentation.scopeLabel}`
    : ZONE_SCOPED.has(id) && filters.zone !== "all"
      ? `, ${zoneLabel(filters.zone)}`
      : "";
  const accessibleName =
    (empty
      ? `${label}, ${emptyCopy}`
      : `${label}, ${result.value} ${unit}${status ? `, ${status}` : ""}`) + zoneNote;

  return (
    <Link
      className="indicator-card"
      to={presentation?.href ?? indicatorHref(id, filters)}
      aria-label={accessibleName}
    >
      <span className="indicator-label-row">
        <span className="indicator-label">{label}</span>
        <span className="indicator-arrow" aria-hidden="true">
          ↗
        </span>
      </span>
      <span className={empty ? "indicator-message" : "indicator-value"}>
        {empty ? (
          copy
        ) : (
          <>
            <span className="indicator-number">{copy}</span>
            <span className="indicator-unit">{unit}</span>
          </>
        )}
      </span>
      {status && (
        <span className={`indicator-status indicator-status-${result.status}`}>
          <span className="indicator-status-icon" aria-hidden="true">
            !
          </span>
          {status}
        </span>
      )}
    </Link>
  );
}
