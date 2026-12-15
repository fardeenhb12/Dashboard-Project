import { useState } from "react";
import {
  isDefaultFilters,
  RANGE_OPTIONS,
  type DashboardFilters,
  type RangePreset,
} from "../app/dashboardFilters";
import type { ZoneFilter } from "../domain/dashboard";
import { ZONES } from "../data/zones";

export interface FilterBarProps {
  filters: DashboardFilters;
  onChange: (next: DashboardFilters) => void;
  onRefresh: () => void;
  hideZone?: boolean;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isOrderedDateRange(from: string, to: string): boolean {
  if (!ISO_DATE_RE.test(from) || !ISO_DATE_RE.test(to)) return false;
  const fromMs = Date.parse(`${from}T00:00:00.000Z`);
  const toMs = Date.parse(`${to}T00:00:00.000Z`);
  return (
    Number.isFinite(fromMs) &&
    Number.isFinite(toMs) &&
    new Date(fromMs).toISOString().slice(0, 10) === from &&
    new Date(toMs).toISOString().slice(0, 10) === to &&
    from <= to
  );
}

export function FilterBar({
  filters,
  onChange,
  onRefresh,
  hideZone = false,
}: FilterBarProps) {
  const filtersKey = `${filters.range}:${filters.from}:${filters.to}`;
  const [draft, setDraft] = useState<{
    key: string;
    from: string;
    to: string;
  } | null>(null);

  const hasInvalidDraft = draft !== null && draft.key === filtersKey;
  const fromValue = hasInvalidDraft ? draft.from : filters.from;
  const toValue = hasInvalidDraft ? draft.to : filters.to;
  const canReset = hideZone ? filters.range !== "7" : !isDefaultFilters(filters);

  function handleZoneChange(zone: ZoneFilter) {
    onChange({ ...filters, zone });
  }

  function handleRangeChange(range: RangePreset) {
    setDraft(null);
    onChange({
      ...filters,
      range,
      from: range === "custom" ? filters.from : "",
      to: range === "custom" ? filters.to : "",
    });
  }

  function handleDateChange(nextFrom: string, nextTo: string) {
    if (isOrderedDateRange(nextFrom, nextTo)) {
      setDraft(null);
      onChange({ ...filters, range: "custom", from: nextFrom, to: nextTo });
      return;
    }
    setDraft({ key: filtersKey, from: nextFrom, to: nextTo });
  }

  function handleReset() {
    setDraft(null);
    onChange({
      zone: hideZone ? filters.zone : "all",
      range: "7",
      from: "",
      to: "",
    });
  }

  return (
    <div className="filter-bar">
      {!hideZone && (
        <div className="filter-field">
          <label htmlFor="zone-filter">Zone</label>
          <select
            id="zone-filter"
            value={filters.zone}
            onChange={(event) => handleZoneChange(event.target.value)}
          >
            <option value="all">All zones</option>
            {ZONES.map((zone) => (
              <option key={zone.id} value={zone.id}>
                {zone.name}
              </option>
            ))}
            <option value="unassigned">Unassigned</option>
          </select>
        </div>
      )}

      <div className="filter-field">
        <label htmlFor="range-filter">Date range</label>
        <select
          id="range-filter"
          value={filters.range}
          onChange={(event) => handleRangeChange(event.target.value as RangePreset)}
        >
          {RANGE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {filters.range === "custom" && (
        <>
          <div className="filter-field">
            <label htmlFor="from-date">From</label>
            <input
              id="from-date"
              type="date"
              max={toValue || undefined}
              value={fromValue}
              aria-invalid={hasInvalidDraft ? "true" : undefined}
              onChange={(event) => handleDateChange(event.target.value, toValue)}
            />
          </div>
          <div className="filter-field">
            <label htmlFor="to-date">To</label>
            <input
              id="to-date"
              type="date"
              min={fromValue || undefined}
              value={toValue}
              aria-invalid={hasInvalidDraft ? "true" : undefined}
              onChange={(event) => handleDateChange(fromValue, event.target.value)}
            />
          </div>
        </>
      )}

      {canReset && (
        <button type="button" className="btn" onClick={handleReset}>
          Reset filters
        </button>
      )}

      <button type="button" className="btn btn-primary" onClick={onRefresh}>
        Refresh
      </button>

      {hasInvalidDraft && (
        <p className="filter-error" role="alert">
          Select a start date on or before the end date.
        </p>
      )}
    </div>
  );
}
