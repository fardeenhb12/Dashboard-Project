import type { DashboardQuery, ZoneFilter } from "../domain/dashboard";
import { DAY_MS } from "../data/time";
import { ZONES } from "../data/zones";

export type RangePreset = "7" | "30" | "90" | "custom";

export interface DashboardFilters {
  zone: ZoneFilter;
  range: RangePreset;
  from: string;
  to: string;
}

export const DEFAULT_FILTERS: DashboardFilters = {
  zone: "all",
  range: "7",
  from: "",
  to: "",
};

export const RANGE_OPTIONS: { value: RangePreset; label: string }[] = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "custom", label: "Custom" },
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidZone(raw: string | null): raw is ZoneFilter {
  return raw === "all" || raw === "unassigned" || ZONES.some((zone) => zone.id === raw);
}

function isValidIsoDate(raw: string | null): raw is string {
  if (raw === null || !ISO_DATE_RE.test(raw)) return false;
  const ms = Date.parse(`${raw}T00:00:00.000Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === raw;
}

export function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// A raw `from`/`to` value is a local calendar day, not an instant.
function localDay(raw: string): Date | null {
  if (!isValidIsoDate(raw)) return null;
  const [year, month, day] = raw.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function calendarDayNumber(raw: string): number {
  const [year, month, day] = raw.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

export function parseFilters(search: string): DashboardFilters {
  const params = new URLSearchParams(search);
  const rawZone = params.get("zone");
  const zone: ZoneFilter = isValidZone(rawZone) ? rawZone : "all";
  const rawRange = params.get("range");

  if (rawRange === "7" || rawRange === "30" || rawRange === "90") {
    return { zone, range: rawRange, from: "", to: "" };
  }

  if (rawRange === "custom") {
    const from = params.get("from");
    const to = params.get("to");
    if (isValidIsoDate(from) && isValidIsoDate(to) && from <= to) {
      return { zone, range: "custom", from, to };
    }
  }

  return { zone, range: "7", from: "", to: "" };
}

export function filtersToSearch(filters: DashboardFilters): string {
  const params = new URLSearchParams();
  params.set("zone", filters.zone);
  params.set("range", filters.range);
  if (filters.range === "custom") {
    params.set("from", filters.from);
    params.set("to", filters.to);
  }
  return `?${params.toString()}`;
}

export function completeCustomRange(
  filters: DashboardFilters,
  now: Date,
): DashboardFilters {
  if (filters.range !== "custom" || (filters.from !== "" && filters.to !== "")) {
    return filters;
  }

  const to = filters.to || isoDate(now);
  const toDate = localDay(to) ?? now;
  const from =
    filters.from ||
    isoDate(new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate() - 6));

  return { ...filters, from, to };
}

export function isDefaultFilters(filters: DashboardFilters): boolean {
  return (
    filters.zone === DEFAULT_FILTERS.zone &&
    filters.range === DEFAULT_FILTERS.range &&
    filters.from === DEFAULT_FILTERS.from &&
    filters.to === DEFAULT_FILTERS.to
  );
}

export function filtersToQuery(
  filters: DashboardFilters,
  now: Date = new Date(),
): DashboardQuery {
  if (
    filters.range === "custom" &&
    isValidIsoDate(filters.from) &&
    isValidIsoDate(filters.to) &&
    filters.from <= filters.to
  ) {
    const fromDate = localDay(filters.from)!;
    const toDate = localDay(filters.to)!;
    const rangeDays = calendarDayNumber(filters.to) - calendarDayNumber(filters.from) + 1;
    return {
      zone: filters.zone,
      rangeDays,
      from: fromDate.toISOString(),
      to: new Date(
        toDate.getFullYear(),
        toDate.getMonth(),
        toDate.getDate(),
        23,
        59,
        59,
        999,
      ).toISOString(),
    };
  }

  const rangeDays = filters.range === "custom" ? 7 : Number(filters.range);
  return {
    zone: filters.zone,
    rangeDays,
    from: new Date(now.getTime() - rangeDays * DAY_MS).toISOString(),
    to: now.toISOString(),
  };
}
