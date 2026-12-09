import { expect, test } from "vitest";
import { createDashboardFixture } from "./dashboardFixture";
import { ZONES, zoneLabel, zoneName } from "./zones";

test("every zone in the fixture exists in the catalog", () => {
  const fixture = createDashboardFixture(new Date("2026-12-07T12:00:00.000Z"));
  const ids = new Set(ZONES.map((zone) => zone.id));
  for (const request of fixture.requests) expect(ids).toContain(request.zoneId);
  for (const transfer of fixture.transfers) expect(ids).toContain(transfer.zoneId);
});

test("labels cover all, unassigned, and central", () => {
  expect(zoneLabel("all")).toBe("All zones");
  expect(zoneLabel("unassigned")).toBe("Unassigned");
  expect(zoneLabel("zone-north")).toBe("North Zone");
  expect(zoneName(null)).toBe("Central");
  expect(zoneName("unknown-zone")).toBe("unknown-zone");
});
