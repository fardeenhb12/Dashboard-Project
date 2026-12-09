import { describe, expect, test } from "vitest";
import {
  completeCustomRange,
  DEFAULT_FILTERS,
  filtersToQuery,
  filtersToSearch,
  isDefaultFilters,
  isoDate,
  parseFilters,
} from "./dashboardFilters";
import { DAY_MS } from "../data/time";

const NOW = new Date("2026-12-07T12:00:00.000Z");

describe("dashboardFilters", () => {
  test("an empty search gives the default view", () => {
    expect(parseFilters("")).toEqual(DEFAULT_FILTERS);
    expect(isDefaultFilters(DEFAULT_FILTERS)).toBe(true);
  });

  test("unknown or broken values fall back instead of throwing", () => {
    expect(parseFilters("?zone=mars&range=42")).toEqual(DEFAULT_FILTERS);
    expect(parseFilters("?range=custom")).toEqual(DEFAULT_FILTERS);
    expect(parseFilters("?range=custom&from=2026-12-07&to=2026-11-01")).toEqual(
      DEFAULT_FILTERS,
    );
    expect(
      parseFilters("?zone=zone-north&range=custom&from=2026-02-30&to=2026-03-01"),
    ).toEqual({
      ...DEFAULT_FILTERS,
      zone: "zone-north",
    });
  });

  test("round-trips a custom range through the URL", () => {
    const filters = {
      zone: "zone-north",
      range: "custom",
      from: "2026-11-01",
      to: "2026-11-30",
    } as const;
    expect(filtersToSearch(filters)).toBe(
      "?zone=zone-north&range=custom&from=2026-11-01&to=2026-11-30",
    );
    expect(parseFilters(filtersToSearch(filters))).toEqual(filters);
    expect(isDefaultFilters(filters)).toBe(false);
  });

  test("a preset is a rolling window ending now", () => {
    const query = filtersToQuery({ ...DEFAULT_FILTERS, range: "30" }, NOW);
    expect(query.rangeDays).toBe(30);
    expect(query.to).toBe(NOW.toISOString());
    expect(Date.parse(query.to) - Date.parse(query.from)).toBe(30 * DAY_MS);
  });

  test("a custom range covers full local calendar days", () => {
    const query = filtersToQuery(
      { zone: "all", range: "custom", from: "2026-11-01", to: "2026-11-30" },
      NOW,
    );
    expect(query.rangeDays).toBe(30);
    expect(query.from).toBe(new Date(2026, 10, 1, 0, 0, 0, 0).toISOString());
    expect(query.to).toBe(new Date(2026, 10, 30, 23, 59, 59, 999).toISOString());
  });

  test("isoDate reads the local calendar day, not the UTC one", () => {
    expect(isoDate(new Date(2026, 11, 9, 3, 0, 0, 0))).toBe("2026-12-09");
  });

  test("an empty custom range is filled with the last seven local days", () => {
    expect(isoDate(NOW)).toBe("2026-12-07");
    const early = new Date(2026, 11, 9, 3, 0, 0, 0);
    expect(completeCustomRange({ ...DEFAULT_FILTERS, range: "custom" }, early)).toEqual({
      zone: "all",
      range: "custom",
      from: "2026-12-03",
      to: "2026-12-09",
    });
  });
});
