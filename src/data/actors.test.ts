import { describe, expect, test } from "vitest";
import { DEMO_ROLES, officeLevelForRole, type DemoRole } from "../domain/access";
import { OFFICES } from "./offices";
import {
  ACTORS,
  actorById,
  actorsForOffice,
  defaultActorId,
  roleLabel,
} from "./actors";

const OFFICE_IDS = ["admin", ...OFFICES.map((office) => office.id)];

describe("demo actors", () => {
  test("cover every role in the §3 matrix", () => {
    const roles = new Set(ACTORS.map((actor) => actor.role));
    for (const role of DEMO_ROLES) {
      expect(roles, `missing role ${role}`).toContain(role);
    }
  });

  test("every office has at least two actors, so self-approval is testable", () => {
    for (const officeId of OFFICE_IDS) {
      expect(actorsForOffice(officeId).length, officeId).toBeGreaterThanOrEqual(2);
    }
  });

  test("each actor sits at an office matching the role level", () => {
    for (const actor of ACTORS) {
      const level = officeLevelForRole(actor.role);
      if (level === "all" || level === "admin") {
        expect(actor.officeId, actor.id).toBe("admin");
        continue;
      }
      const office = OFFICES.find((candidate) => candidate.id === actor.officeId);
      expect(office, `${actor.id} office ${actor.officeId}`).toBeDefined();
      expect(office?.role, actor.id).toBe(level);
    }
  });

  test("ids and names are unique and grants are off by default", () => {
    const ids = new Set(ACTORS.map((actor) => actor.id));
    expect(ids.size).toBe(ACTORS.length);
    expect(new Set(ACTORS.map((actor) => actor.name)).size).toBe(ACTORS.length);
    for (const actor of ACTORS) {
      expect(actor.approveBeyondAvailableStockAt, actor.id).toEqual([]);
    }
  });

  test("lookup and defaults stay inside the requested office", () => {
    for (const officeId of OFFICE_IDS) {
      const defaultId = defaultActorId(officeId);
      const actor = actorById(defaultId);
      expect(actor?.officeId).toBe(officeId);
      expect(actorsForOffice(officeId)).toContain(actor);
    }
    expect(actorById("nobody")).toBeNull();
    expect(actorsForOffice("nobody")).toEqual([]);
  });

  test("every role has a human-readable label", () => {
    const labels = new Set(DEMO_ROLES.map((role) => roleLabel(role as DemoRole)));
    expect(labels.size).toBe(DEMO_ROLES.length);
    for (const label of labels) expect(label.length).toBeGreaterThan(3);
  });
});
